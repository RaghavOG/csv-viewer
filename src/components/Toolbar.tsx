'use client';

import React, { useState } from 'react';
import {
  Plus,
  Upload,
  ZoomIn,
  ZoomOut,
  Maximize,
  Moon,
  Sun,
  HelpCircle,
  Sparkles,
  GitCompare,
  GitMerge,
  FileSpreadsheet,
  Heart,
  Share2,
  FolderDown,
  FolderUp,
  Users,
  Check,
  Trash2,
  FileCode,
} from 'lucide-react';

const GithubIcon = ({ className = 'w-3.5 h-3.5' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
    <path d="M9 18c-4.51 2-5-2-7-2" />
  </svg>
);

interface ToolbarProps {
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onFitAll: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenPasteModal: () => void;
  onOpenDocModal?: () => void;
  onUploadFile: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onAddSample: () => void;
  onOpenDiffModal: () => void;
  onOpenJoinModal?: () => void;
  onOpenHelp: () => void;
  onExportWorkspace: () => void;
  onImportWorkspace: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onClearAll?: () => void;
  totalTables: number;
  peerCount: number;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  zoom,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onFitAll,
  theme,
  onToggleTheme,
  onOpenPasteModal,
  onOpenDocModal,
  onUploadFile,
  onAddSample,
  onOpenDiffModal,
  onOpenJoinModal,
  onOpenHelp,
  onExportWorkspace,
  onImportWorkspace,
  onClearAll,
  totalTables,
  peerCount,
}) => {
  const [copiedLink, setCopiedLink] = useState(false);

  const handleShare = () => {
    if (typeof window !== 'undefined') {
      navigator.clipboard.writeText('https://csvee.vercel.app');
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  return (
    <>
      {/* Top Floating App Bar */}
      <header className="fixed top-4 left-4 right-4 z-40 flex items-center justify-between pointer-events-none">
        {/* Logo and Brand */}
        <div className="pointer-events-auto flex items-center gap-3 px-4 py-2 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md shadow-lg border border-slate-200/80 dark:border-slate-800/80 select-none">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center text-white shadow-md shadow-indigo-500/25">
            <FileSpreadsheet className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-sm tracking-tight text-slate-900 dark:text-slate-100">
                CSVee
              </span>
              <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded-full bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800/60">
                canvas
              </span>
            </div>
            <div className="flex items-center gap-2 text-[10px] text-slate-400 dark:text-slate-500">
              <span>{totalTables} table{totalTables === 1 ? '' : 's'}</span>
              <span>•</span>
              <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                <Users className="w-2.5 h-2.5" />
                <span>{peerCount + 1} online</span>
              </span>
            </div>
          </div>
        </div>

        {/* Center Canvas Action Bar */}
        <div className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-xl border border-slate-200/90 dark:border-slate-800/90">
          {/* Paste CSV / New Table */}
          <button
            onClick={onOpenPasteModal}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-md shadow-indigo-600/20 transition-all hover:scale-[1.02] active:scale-[0.98]"
            title="Paste CSV or Tabular Data (Ctrl+V directly on canvas)"
          >
            <Plus className="w-4 h-4" />
            <span>Paste CSV</span>
          </button>

          {/* Paste Markdown / Text / Code */}
          {onOpenDocModal && (
            <button
              onClick={onOpenDocModal}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors"
              title="Paste or write Markdown, Plain Text, or Code"
              aria-label="New Note or Code"
            >
              <FileCode className="w-3.5 h-3.5 text-indigo-500" />
              <span className="hidden sm:inline">Note / Code</span>
            </button>
          )}

          {/* Upload File */}
          <label
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer transition-colors"
            title="Upload CSV / TSV / JSON / Markdown / Code file"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload</span>
            <input
              type="file"
              accept=".csv,.tsv,.txt,.json,.md,.markdown,.ts,.tsx,.js,.jsx,.py,.sql,.html,.css,.sh,.yml,.yaml,.go,.rs"
              onChange={onUploadFile}
              className="hidden"
            />
          </label>

          {/* Add Sample */}
          <button
            onClick={onAddSample}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium transition-colors"
            title="Add sample dataset to plane"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span className="hidden sm:inline">Add Sample</span>
          </button>

          {/* Compare Tables */}
          {totalTables >= 2 && (
            <>
              <button
                onClick={onOpenDiffModal}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium transition-colors"
                title="Compare schema & differences between 2 tables"
              >
                <GitCompare className="w-3.5 h-3.5 text-purple-500" />
                <span className="hidden sm:inline">Compare</span>
              </button>

              {onOpenJoinModal && (
                <button
                  onClick={onOpenJoinModal}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium transition-colors"
                  title="Join / VLOOKUP two tables together"
                >
                  <GitMerge className="w-3.5 h-3.5 text-emerald-500" />
                  <span className="hidden sm:inline">Join</span>
                </button>
              )}
            </>
          )}

          <div className="w-[1px] h-4 bg-slate-200 dark:bg-slate-700 mx-0.5" />

          {/* Export Workspace */}
          <button
            onClick={onExportWorkspace}
            className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs transition-colors"
            title="Export Entire Workspace as .csvee (Excalidraw-style file)"
          >
            <FolderDown className="w-3.5 h-3.5" />
          </button>

          {/* Import Workspace */}
          <label
            className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs cursor-pointer transition-colors"
            title="Import Workspace (.csvee, .planecsv, or .json)"
          >
            <FolderUp className="w-3.5 h-3.5" />
            <input
              type="file"
              accept=".csvee,.planecsv,.json"
              onChange={onImportWorkspace}
              className="hidden"
            />
          </label>

          {/* Clear All Tables */}
          {totalTables > 0 && onClearAll && (
            <button
              onClick={() => {
                if (window.confirm('Clear all tables from the canvas? You can export your workspace first.')) {
                  onClearAll();
                }
              }}
              className="p-1.5 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-400 hover:text-rose-500 text-xs transition-colors"
              title="Clear all tables from canvas"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Share Live Link */}
          <button
            onClick={handleShare}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-indigo-600 dark:text-indigo-400 text-xs font-semibold transition-colors"
            title="Share live room link for collaboration"
          >
            {copiedLink ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-500" />
                <span className="text-emerald-500 text-[11px]">Copied!</span>
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Share</span>
              </>
            )}
          </button>
        </div>

        {/* Right Controls: Branding + Theme + Help */}
        <div className="pointer-events-auto flex items-center gap-2">
          {/* RaghavOG Branding Badge */}
          <a
            href="https://github.com/RaghavOG"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md shadow-lg border border-slate-200/80 dark:border-slate-800/80 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:border-indigo-300 dark:hover:border-indigo-800 transition-all group"
            title="Visit RaghavOG on GitHub"
          >
            <span>Made with</span>
            <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500 group-hover:scale-125 transition-transform" />
            <span>by</span>
            <span className="font-bold bg-gradient-to-r from-indigo-500 to-purple-600 bg-clip-text text-transparent">
              RaghavOG
            </span>
            <GithubIcon className="w-3.5 h-3.5 ml-0.5 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200" />
          </a>

          {/* Dark / Light Toggle */}
          <button
            onClick={onToggleTheme}
            className="p-2.5 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md shadow-lg border border-slate-200/80 dark:border-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-600" />}
          </button>

          {/* Shortcuts Help */}
          <button
            onClick={onOpenHelp}
            className="p-2.5 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md shadow-lg border border-slate-200/80 dark:border-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="Shortcuts & Tips"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Bottom-Right Zoom & Viewport Widget */}
      <div className="fixed bottom-4 right-4 z-40 flex items-center gap-1 p-1.5 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md shadow-xl border border-slate-200/80 dark:border-slate-800/80 select-none">
        <button
          onClick={onZoomOut}
          className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title="Zoom Out (Ctrl -)"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={onResetZoom}
          className="px-2.5 py-1 text-xs font-mono font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
          title="Reset Zoom to 100%"
        >
          {Math.round(zoom * 100)}%
        </button>

        <button
          onClick={onZoomIn}
          className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title="Zoom In (Ctrl +)"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>

        <div className="w-[1px] h-4 bg-slate-200 dark:bg-slate-700 mx-1" />

        <button
          onClick={onFitAll}
          className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title="Zoom to Fit All Tables"
        >
          <Maximize className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Bottom-Left Canvas Hint Banner */}
      <div className="fixed bottom-4 left-4 z-40 pointer-events-none hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/80 dark:bg-slate-900/80 backdrop-blur border border-slate-200/70 dark:border-slate-800/70 text-[11px] text-slate-500 dark:text-slate-400 select-none">
        <span>💡 Paste directly with <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px] text-slate-700 dark:text-slate-300">Ctrl+V</kbd> anywhere</span>
        <span>•</span>
        <span>Connect: Drag circle ports</span>
        <span>•</span>
        <span>Formulas: <code className="font-mono text-indigo-500">=SUM(Col)</code></span>
      </div>
    </>
  );
};
