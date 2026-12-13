import { get, set, del, delMany } from 'idb-keyval';
import { CSVNode, ConnectorArrow, TableRow } from '@/types';

const TABLES_KEY = 'plane_csv_tables_idb';
const ARROWS_KEY = 'plane_csv_arrows_idb';

export const DEFAULT_PAGE_SIZE = 1000;
const MAX_CACHED_PAGES_PER_TABLE = 6;

const pageKey = (tableId: string, pageIndex: number) => `csvee_page_${tableId}_${pageIndex}`;

/**
 * Bounded LRU cache: tableId -> Map<pageIndex, TableRow[]>
 * Map preserves insertion order; we delete+set on access to keep MRU at the end.
 */
const pageCache = new Map<string, Map<number, TableRow[]>>();
const inFlightLoads = new Map<string, Promise<TableRow[] | null>>();

function getTableCache(tableId: string): Map<number, TableRow[]> {
  let cache = pageCache.get(tableId);
  if (!cache) {
    cache = new Map();
    pageCache.set(tableId, cache);
  }
  return cache;
}

function setCachedPage(tableId: string, pageIndex: number, rows: TableRow[]): void {
  const cache = getTableCache(tableId);
  if (cache.has(pageIndex)) {
    cache.delete(pageIndex);
  }
  cache.set(pageIndex, rows);

  // Evict least-recently-used pages beyond the RAM budget
  while (cache.size > MAX_CACHED_PAGES_PER_TABLE) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey === undefined) break;
    cache.delete(oldestKey);
  }
}

export function getCachedTablePage(tableId: string, pageIndex: number): TableRow[] | undefined {
  const cache = pageCache.get(tableId);
  if (!cache) return undefined;
  const rows = cache.get(pageIndex);
  if (rows !== undefined) {
    // Refresh LRU order
    cache.delete(pageIndex);
    cache.set(pageIndex, rows);
  }
  return rows;
}

export function getCachedPagesSnapshot(tableId: string): TableRow[][] {
  const cache = pageCache.get(tableId);
  if (!cache) return [];
  return Array.from(cache.values());
}

/**
 * Persist a single page of rows to IndexedDB (and optionally cache it in RAM)
 */
export async function saveTablePage(
  tableId: string,
  pageIndex: number,
  rows: TableRow[],
  cacheInRam = false
): Promise<void> {
  await set(pageKey(tableId, pageIndex), rows);
  if (cacheInRam) {
    setCachedPage(tableId, pageIndex, rows);
  }
}

/**
 * Load a single page of rows from LRU cache or IndexedDB
 */
export async function loadTablePage(tableId: string, pageIndex: number): Promise<TableRow[] | null> {
  const cached = getCachedTablePage(tableId, pageIndex);
  if (cached) return cached;

  const inflightKey = pageKey(tableId, pageIndex);
  const existing = inFlightLoads.get(inflightKey);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const data = await get<TableRow[]>(inflightKey);
      if (Array.isArray(data)) {
        setCachedPage(tableId, pageIndex, data);
        return data;
      }
      return null;
    } catch (err) {
      console.warn(`Failed to load page ${pageIndex} for table ${tableId}`, err);
      return null;
    } finally {
      inFlightLoads.delete(inflightKey);
    }
  })();

  inFlightLoads.set(inflightKey, promise);
  return promise;
}

/**
 * Prefetch a page into the LRU cache without blocking
 */
export function prefetchTablePage(tableId: string, pageIndex: number, totalPages: number): void {
  if (pageIndex < 0 || pageIndex >= totalPages) return;
  if (getCachedTablePage(tableId, pageIndex)) return;
  void loadTablePage(tableId, pageIndex);
}

export interface PagedSearchMatch {
  rowIndex: number;
  row: TableRow;
}

export interface PagedSearchResult {
  matches: PagedSearchMatch[];
  truncated: boolean;
}

/**
 * Stream-scan IndexedDB pages for a search query without loading the entire table into RAM.
 * Yields to the main thread periodically and aborts cleanly if a newer query supersedes it.
 */
export async function searchTablePages(
  tableId: string,
  totalRows: number,
  pageSize: number,
  queryOrPredicate: string | ((row: TableRow) => boolean),
  options?: { maxResults?: number; signal?: AbortSignal }
): Promise<PagedSearchResult> {
  const maxResults = options?.maxResults ?? 5000;
  const signal = options?.signal;

  let predicate: (row: TableRow) => boolean;
  if (typeof queryOrPredicate === 'function') {
    predicate = queryOrPredicate;
  } else {
    const q = queryOrPredicate.trim().toLowerCase();
    if (!q) return { matches: [], truncated: false };
    predicate = (row) =>
      row.some((cell) => cell !== null && cell !== undefined && String(cell).toLowerCase().includes(q));
  }

  const totalPages = Math.ceil(totalRows / pageSize);
  const matches: PagedSearchMatch[] = [];

  for (let p = 0; p < totalPages; p++) {
    if (signal?.aborted) return { matches: [], truncated: false };

    const pageRows = getCachedTablePage(tableId, p) ?? (await get<TableRow[]>(pageKey(tableId, p)));
    if (!Array.isArray(pageRows)) continue;

    const baseIdx = p * pageSize;
    for (let i = 0; i < pageRows.length; i++) {
      const row = pageRows[i];
      if (predicate(row)) {
        matches.push({ rowIndex: baseIdx + i, row });
        if (matches.length >= maxResults) {
          return { matches, truncated: true };
        }
      }
    }

    if ((p + 1) % 5 === 0) {
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  return { matches, truncated: false };
}

export function compareCellValues(a: unknown, b: unknown, direction: 'asc' | 'desc'): number {
  const isAsc = direction === 'asc';
  if (a === null || a === undefined || a === '') return isAsc ? 1 : -1;
  if (b === null || b === undefined || b === '') return isAsc ? -1 : 1;

  const numA = typeof a === 'number' ? a : Number(String(a).replace(/[$,€£₹,\s]/g, ''));
  const numB = typeof b === 'number' ? b : Number(String(b).replace(/[$,€£₹,\s]/g, ''));

  if (!isNaN(numA) && !isNaN(numB) && String(a).trim() !== '' && String(b).trim() !== '') {
    return isAsc ? numA - numB : numB - numA;
  }

  return isAsc ? String(a).localeCompare(String(b)) : String(b).localeCompare(String(a));
}

/**
 * Build a lightweight sorted row-index map for a paged table by scanning only the target column
 * one IndexedDB page at a time, keeping full row payloads out of RAM.
 */
export async function buildPagedSortIndex(
  tableId: string,
  totalRows: number,
  pageSize: number,
  colIdx: number,
  direction: 'asc' | 'desc',
  signal?: AbortSignal
): Promise<number[]> {
  const totalPages = Math.ceil(totalRows / pageSize);
  const entries: { rowIndex: number; val: unknown }[] = [];

  for (let p = 0; p < totalPages; p++) {
    if (signal?.aborted) return [];
    const pageRows = getCachedTablePage(tableId, p) ?? (await get<TableRow[]>(pageKey(tableId, p)));
    if (!Array.isArray(pageRows)) continue;

    const baseIdx = p * pageSize;
    for (let i = 0; i < pageRows.length; i++) {
      entries.push({ rowIndex: baseIdx + i, val: pageRows[i]?.[colIdx] });
    }

    if ((p + 1) % 10 === 0) {
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  if (signal?.aborted) return [];
  entries.sort((a, b) => compareCellValues(a.val, b.val, direction));
  return entries.map((e) => e.rowIndex);
}

/**
 * Delete all IndexedDB pages and LRU cache entries for a paged table
 */
export async function deleteTablePages(
  tableId: string,
  totalRows: number,
  pageSize = DEFAULT_PAGE_SIZE
): Promise<void> {
  pageCache.delete(tableId);
  const pageCount = Math.ceil(totalRows / pageSize);
  if (pageCount <= 0) return;

  const keys = Array.from({ length: pageCount }, (_, i) => pageKey(tableId, i));
  try {
    await delMany(keys);
  } catch {
    for (const k of keys) {
      await del(k).catch(() => {});
    }
  }
}

/**
 * Save tables to IndexedDB with multi-gigabyte capacity.
 * Paged tables store rows separately per page, so we strip rows here.
 */
export async function saveTablesToStorage(tables: CSVNode[]): Promise<void> {
  const sanitized = tables.map((t) => (t.isPaged ? { ...t, rows: [], isStreaming: false } : t));
  try {
    await set(TABLES_KEY, sanitized);
  } catch (err) {
    console.warn('IndexedDB save failed, falling back to localStorage', err);
    try {
      localStorage.setItem('plane_csv_tables', JSON.stringify(sanitized.slice(0, 50)));
    } catch {
      // Quota exceeded
    }
  }
}

/**
 * Load tables from IndexedDB (or fallback to legacy localStorage)
 */
export async function loadTablesFromStorage(): Promise<CSVNode[] | null> {
  try {
    const data = await get<CSVNode[]>(TABLES_KEY);
    if (data && Array.isArray(data) && data.length > 0) {
      return data;
    }
  } catch (err) {
    console.warn('IndexedDB read error', err);
  }

  // Fallback to localStorage migration
  try {
    const legacy = localStorage.getItem('plane_csv_tables');
    if (legacy) {
      const parsed = JSON.parse(legacy);
      if (Array.isArray(parsed) && parsed.length > 0) {
        // Migrate to IndexedDB
        await set(TABLES_KEY, parsed);
        return parsed;
      }
    }
  } catch {
    // Ignore
  }

  return null;
}

/**
 * Save connector arrows
 */
export async function saveArrowsToStorage(arrows: ConnectorArrow[]): Promise<void> {
  try {
    await set(ARROWS_KEY, arrows);
  } catch {
    // Ignore
  }
}

/**
 * Load connector arrows
 */
export async function loadArrowsFromStorage(): Promise<ConnectorArrow[]> {
  try {
    const data = await get<ConnectorArrow[]>(ARROWS_KEY);
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}
