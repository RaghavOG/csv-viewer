export type ColumnType = 'text' | 'number' | 'currency' | 'date' | 'boolean' | 'url' | 'email';

export type CellValue = string | number | boolean | null;
export type TableRow = CellValue[];

export interface CSVNode {
  id: string;
  title: string;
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
