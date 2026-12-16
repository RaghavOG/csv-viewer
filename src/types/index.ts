export type ColumnType = 'text' | 'number' | 'currency' | 'date' | 'boolean' | 'url' | 'email';
export type NodeType = 'csv' | 'markdown' | 'text' | 'code';

export type CellValue = string | number | boolean | null;
export type TableRow = CellValue[];

export interface CSVNode {
  id: string;
  title: string;
  /** Card type: 'csv' (default) or document types 'markdown' | 'text' | 'code' */
  nodeType?: NodeType;
  /** Raw content when nodeType is 'markdown' | 'text' | 'code' */
  content?: string;
  /** Language identifier when nodeType is 'code' */
  codeLanguage?: string;
  /** View/edit mode for document/code cards */
  docViewMode?: 'view' | 'edit' | 'split';
  /** Font size in px for document/code cards */
  docFontSize?: number;
  /** Use monospace font in plain text cards */
  docMono?: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  headers: string[];
  rows: TableRow[];
  /** True when rows are stored in IndexedDB pages instead of all in RAM */
  isPaged?: boolean;
  /** Total number of rows when isPaged is true */
  totalRows?: number;
  /** Rows per IndexedDB page when isPaged is true */
  pageSize?: number;
  /** True while a file is actively streaming into IndexedDB */
  isStreaming?: boolean;
  delimiter: string;
  color: 'indigo' | 'emerald' | 'sky' | 'amber' | 'rose' | 'purple' | 'slate';
  isMinimized: boolean;
  isMaximized: boolean;
  sortColumn: number | null;
  sortDirection: 'asc' | 'desc' | null;
  searchQuery: string;
  hiddenColumns: number[];
  /** Collapsed column indices (rendered as narrow expandable strips) */
  collapsedColumns?: number[];
  columnAlignments: Record<number, 'left' | 'center' | 'right'>;
  /** Horizontal cell padding (in px) controlling space between columns (default 12) */
  columnSpacing?: number;
  /** Wrap long cell text across multiple lines instead of truncating */
  wrapText?: boolean;
  hasHeaderRow: boolean;
  showStats: boolean;
  viewMode: 'table' | 'chart';
  chartConfig?: {
    xCol: number;
    yCol: number;
    chartType: 'bar' | 'line';
  };
}

export interface ConnectorArrow {
  id: string;
  fromNodeId: string;
  fromSide: 'top' | 'right' | 'bottom' | 'left';
  toNodeId: string;
  toSide: 'top' | 'right' | 'bottom' | 'left';
  label?: string;
  color?: string;
}

export interface PeerCursor {
  id: string;
  name: string;
  color: string;
  x: number;
  y: number;
  lastActive: number;
}

export interface CanvasState {
  pan: { x: number; y: number };
  zoom: number;
  isPanning: boolean;
  theme: 'light' | 'dark';
}
