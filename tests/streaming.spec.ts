import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SYNTHETIC_ROWS = 12500;
const SYNTHETIC_CSV_PATH = path.resolve(__dirname, '../test-results/synthetic-12500.csv');

function ensureSyntheticCsv(filePath: string, rowCount: number) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const lines = ['Row Key,Order ID,Region,Category,Amount ($),Status'];
  const regions = ['North America', 'Europe', 'Asia Pacific', 'Latin America'];
  const categories = ['Workstation', 'Monitor', 'Audio', 'Accessory'];
  const statuses = ['Delivered', 'Shipped', 'Processing'];

  for (let i = 1; i <= rowCount; i++) {
    lines.push(
      `ROW-${i},ORD-${100000 + i},${regions[i % regions.length]},${categories[i % categories.length]},${((i * 37) % 4500) + 49},${statuses[i % statuses.length]}`
    );
  }
  fs.writeFileSync(filePath, lines.join('\n'), 'utf8');
}

test.describe('Streaming CSV Upload & Paged IndexedDB Virtualization', () => {
  test.beforeAll(() => {
    ensureSyntheticCsv(SYNTHETIC_CSV_PATH, SYNTHETIC_ROWS);
  });

  test('streams 12,500-row synthetic CSV into IndexedDB pages and scrolls without keeping all rows in RAM', async ({
    page,
  }) => {
    await page.goto('/');
    await page.waitForSelector('header');

    // Upload the synthetic CSV via the toolbar file input
    const fileInput = page.locator('input[type="file"][accept=".csv,.tsv,.txt,.json"]');
    await fileInput.setInputFiles(SYNTHETIC_CSV_PATH);

    // Card should appear with the uploaded filename and stream up to 12,500 rows
    await expect(page.locator('text=synthetic-12500')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('text=12,500r × 6c')).toBeVisible({ timeout: 20000 });

    // Verify first page row is rendered in the virtualized table
    await expect(page.locator('td:has-text("ROW-1")').first()).toBeVisible();

    // Verify IndexedDB stores pages separately and metadata strips `rows` from RAM/meta
    const idbCheck = await page.evaluate(async () => {
      return await new Promise<{
        hasPagedMeta: boolean;
        metaRowsLen: number | null;
        totalRows: number | null;
        pageKeyCount: number;
      }>((resolve) => {
        const req = indexedDB.open('keyval-store');
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction('keyval', 'readonly');
          const store = tx.objectStore('keyval');
          const keysReq = store.getAllKeys();
          const tablesReq = store.get('plane_csv_tables_idb');

          tx.oncomplete = () => {
            const keys = (keysReq.result as string[]) || [];
            const tables = (tablesReq.result as Array<{ title: string; isPaged?: boolean; rows: unknown[]; totalRows?: number }>) || [];
            const uploaded = tables.find((t) => t.title === 'synthetic-12500');
            const pageKeys = keys.filter((k) => typeof k === 'string' && k.startsWith('csvee_page_'));
            resolve({
              hasPagedMeta: Boolean(uploaded?.isPaged),
              metaRowsLen: uploaded ? uploaded.rows.length : null,
              totalRows: uploaded?.totalRows ?? null,
              pageKeyCount: pageKeys.length,
            });
          };
        };
      });
    });

    expect(idbCheck.hasPagedMeta).toBe(true);
    expect(idbCheck.metaRowsLen).toBe(0);
    expect(idbCheck.totalRows).toBe(SYNTHETIC_ROWS);
    expect(idbCheck.pageKeyCount).toBe(13); // 12,500 rows / 1,000 per page = 13 pages

    // Scroll the uploaded card's virtualized table container near the bottom
    const scrollContainer = page
      .locator('div.overflow-auto')
      .filter({ has: page.locator('th:has-text("Row Key")') })
      .last();

    await scrollContainer.evaluate((el) => {
      el.scrollTop = el.scrollHeight - el.clientHeight;
    });

    // Wait for the last page to load on demand from IndexedDB and render ROW-12500
    await expect(page.locator('td:has-text("ROW-12500")').first()).toBeVisible({ timeout: 10000 });

    // Confirm DOM virtualization keeps rendered <tr> count small even at row 12,500
    const renderedRowCount = await scrollContainer.locator('tbody tr').count();
    expect(renderedRowCount).toBeLessThan(60);

    // Reload the browser and verify paged table persists from IndexedDB
    await page.reload();
    await page.waitForSelector('header');
    await expect(page.locator('text=12,500r × 6c')).toBeVisible({ timeout: 15000 });

    // Open search on the paged table and search for a row on page 12 (ROW-12345)
    const searchBtn = page.locator('button[title="Search rows"]').last();
    await searchBtn.click();
    const searchInput = page.locator('input[placeholder*="Search text or SQL"]').last();
    await searchInput.fill('ROW-12345');

    await expect(page.locator('text=1 matches')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('td:has-text("ROW-12345")').first()).toBeVisible({ timeout: 10000 });

    // SQL-type search on the paged table: test column suggestion & WHERE filtering
    await searchInput.click();
    await searchInput.fill('WHERE Reg');
    const regionSuggestion = page.locator('button:has-text("Region")').last();
    await expect(regionSuggestion).toBeVisible({ timeout: 5000 });
    await regionSuggestion.dispatchEvent('mousedown');
    await expect(searchInput).toHaveValue('WHERE Region ');

    await searchInput.fill("WHERE Region = 'Europe' AND [Row Key] LIKE 'ROW-1234%'");
    await expect(page.locator('span:has-text("SQL")').last()).toBeVisible({ timeout: 5000 });
    await expect(page.locator('td:has-text("ROW-12341")').first()).toBeVisible({ timeout: 10000 });
    await expect(page.locator('td:has-text("ROW-12345")').first()).toBeVisible({ timeout: 10000 });

    // Clear search and test sorting on the 12,500-row paged table
    await page.locator('button:has-text("Clear")').last().click();
    await expect(page.locator('td:has-text("ROW-1")').first()).toBeVisible({ timeout: 10000 });

    // Click Amount ($) sort trigger to sort ascending (min value is 49)
    const amountSortBtn = page.locator('div[title*="Sort by Amount ($)"]').last();
    await amountSortBtn.click();
    await expect(scrollContainer.locator('tbody tr').nth(1).locator('td').nth(5)).toHaveText('49', { timeout: 10000 });
  });
});
