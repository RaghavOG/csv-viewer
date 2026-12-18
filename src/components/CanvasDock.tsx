'use client';

import React from 'react';
import {
  MousePointer2,
  Hand,
  Table2,
  BookOpen,
  Type,
  FileCode,
  Grid,
  Undo2,
  Redo2,
  Map as MapIcon,
} from 'lucide-react';

export type CanvasTool = 'select' | 'hand';

interface CanvasDockProps {
  activeTool: CanvasTool;
  onSelectTool: (tool: CanvasTool) => void;
  onCreateTable: () => void;
  onCreateMarkdown: () => void;
  onCreateText: () => void;
  onCreateCode: () => void;
  snapToGrid: boolean;
  onToggleSnapToGrid: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  showMinimap: boolean;
  onToggleMinimap: () => void;
}

export const CanvasDock: React.FC<CanvasDockProps> = ({
  activeTool,
  onSelectTool,
  onCreateTable,
  onCreateMarkdown,
  onCreateText,
  onCreateCode,
  snapToGrid,
  onToggleSnapToGrid,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  showMinimap,
  onToggleMinimap,
}) => {
  return (
    <div
      onMouseDown={(e) => e.stopPropagation()}
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1 px-2.5 py-1.5 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-2xl border border-slate-200/90 dark:border-slate-800/90 select-none"
    >
      {/* Pointer / Hand Tools */}
      <button
        onClick={() => onSelectTool('select')}
        title="Select & Move Cards (V)"
        aria-label="Select Tool"
        className={`relative p-2 rounded-xl transition-colors ${
          activeTool === 'select'
            ? 'bg-indigo-600 text-white shadow-sm'
            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
        }`}
      >
        <MousePointer2 className="w-4 h-4" />
        <span className="absolute bottom-0.5 right-1 text-[8px] opacity-60 font-mono">V</span>
      </button>

      <button
        onClick={() => onSelectTool('hand')}
        title="Pan Canvas (H)"
        aria-label="Hand Tool"
        className={`relative p-2 rounded-xl transition-colors ${
          activeTool === 'hand'
            ? 'bg-indigo-600 text-white shadow-sm'
            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
        }`}
      >
        <Hand className="w-4 h-4" />
        <span className="absolute bottom-0.5 right-1 text-[8px] opacity-60 font-mono">H</span>
      </button>

      <div className="w-px h-5 bg-slate-200 dark:bg-slate-700 mx-1" />

      {/* Quick-Create Cards */}
      <button
        onClick={onCreateTable}
        title="New Blank Table (S)"
        aria-label="New Blank Table"
        className="relative p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
      >
        <Table2 className="w-4 h-4 text-emerald-500" />
        <span className="absolute bottom-0.5 right-1 text-[8px] opacity-60 font-mono">S</span>
      </button>

      <button
        onClick={onCreateMarkdown}
        title="New Markdown Card (M)"
        aria-label="New Markdown Card"
        className="relative p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
      >
        <BookOpen className="w-4 h-4 text-indigo-500" />
        <span className="absolute bottom-0.5 right-1 text-[8px] opacity-60 font-mono">M</span>
      </button>

      <button
        onClick={onCreateText}
        title="New Plain Text Note (T)"
        aria-label="New Plain Text Note"
        className="relative p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
      >
        <Type className="w-4 h-4 text-amber-500" />
        <span className="absolute bottom-0.5 right-1 text-[8px] opacity-60 font-mono">T</span>
      </button>

      <button
        onClick={onCreateCode}
        title="New Code Card (C)"
        aria-label="New Code Card"
        className="relative p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
      >
        <FileCode className="w-4 h-4 text-sky-500" />
        <span className="absolute bottom-0.5 right-1 text-[8px] opacity-60 font-mono">C</span>
      </button>

      <div className="w-px h-5 bg-slate-200 dark:bg-slate-700 mx-1" />

      {/* Snap to Grid */}
      <button
        onClick={onToggleSnapToGrid}
        title="Snap to 20px Grid (G)"
        aria-label="Toggle Snap to Grid"
        className={`relative p-2 rounded-xl transition-colors ${
          snapToGrid
            ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-300'
            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
        }`}
      >
        <Grid className="w-4 h-4" />
        <span className="absolute bottom-0.5 right-1 text-[8px] opacity-60 font-mono">G</span>
      </button>

      <div className="w-px h-5 bg-slate-200 dark:bg-slate-700 mx-1" />

      {/* Undo / Redo */}
      <button
        onClick={onUndo}
        disabled={!canUndo}
        title="Undo (Ctrl+Z)"
        aria-label="Undo"
        className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 disabled:pointer-events-none transition-colors"
      >
        <Undo2 className="w-4 h-4" />
      </button>

      <button
        onClick={onRedo}
        disabled={!canRedo}
        title="Redo (Ctrl+Shift+Z)"
        aria-label="Redo"
        className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 disabled:pointer-events-none transition-colors"
      >
        <Redo2 className="w-4 h-4" />
      </button>

      <div className="w-px h-5 bg-slate-200 dark:bg-slate-700 mx-1" />

      {/* Minimap Toggle */}
      <button
        onClick={onToggleMinimap}
        title="Toggle Canvas Mini-Map"
        aria-label="Toggle Mini-Map"
        className={`p-2 rounded-xl transition-colors ${
          showMinimap
            ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-300'
            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
        }`}
      >
        <MapIcon className="w-4 h-4" />
      </button>
    </div>
  );
};
