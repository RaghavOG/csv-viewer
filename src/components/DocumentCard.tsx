'use client';

import React, { useState, useRef, useMemo } from 'react';
import {
  FileText,
  FileCode,
  BookOpen,
  Eye,
  Pencil,
  Columns2,
  Search,
  Replace,
  Copy,
  Check,
  Download,
  CopyPlus,
  Minimize2,
  Maximize2,
  Trash2,
  Palette,
  WrapText,
  Minus,
  Plus,
  Bold,
  Italic,
  Heading1,
  Code,
  List,
  Link as LinkIcon,
  Quote,
  Table as TableIcon,
  Wand2,
} from 'lucide-react';
import { CSVNode } from '@/types';
import {
  CODE_LANGUAGES,
  getExtensionForLanguage,
  highlightCodeLine,
} from '@/utils/codeHighlight';
import { renderMarkdown } from '@/utils/markdownRenderer';

interface DocumentCardProps {
  node: CSVNode;
  zoom: number;
  isSelected: boolean;
  onSelect: () => void;
  onUpdate: (updatedNode: Partial<CSVNode>) => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onStartDrag: (e: React.MouseEvent) => void;
  onStartConnecting?: (
    nodeId: string,
    side: 'top' | 'right' | 'bottom' | 'left',
    e: React.MouseEvent
  ) => void;
}

const COLOR_MAP = {
  indigo: {
    banner: 'bg-indigo-600 dark:bg-indigo-700',
    border: 'border-indigo-200 dark:border-indigo-900',
    accent: '#6366f1',
  },
  emerald: {
    banner: 'bg-emerald-600 dark:bg-emerald-700',
    border: 'border-emerald-200 dark:border-emerald-900',
    accent: '#10b981',
  },
  sky: {
    banner: 'bg-sky-600 dark:bg-sky-700',
    border: 'border-sky-200 dark:border-sky-900',
    accent: '#0284c7',
  },
  amber: {
    banner: 'bg-amber-600 dark:bg-amber-700',
    border: 'border-amber-200 dark:border-amber-900',
    accent: '#d97706',
  },
  rose: {
    banner: 'bg-rose-600 dark:bg-rose-700',
    border: 'border-rose-200 dark:border-rose-900',
    accent: '#e11d48',
  },
  purple: {
    banner: 'bg-purple-600 dark:bg-purple-700',
    border: 'border-purple-200 dark:border-purple-900',
    accent: '#9333ea',
  },
  slate: {
    banner: 'bg-slate-700 dark:bg-slate-800',
    border: 'border-slate-200 dark:border-slate-700',
    accent: '#64748b',
  },
};

export const DocumentCard: React.FC<DocumentCardProps> = ({
  node,
  zoom,
  isSelected,
  onSelect,
  onUpdate,
  onDelete,
  onDuplicate,
  onStartDrag,
  onStartConnecting,
}) => {
  const nodeType = node.nodeType ?? 'markdown';
  const content = node.content ?? '';
  const viewMode = node.docViewMode ?? (nodeType === 'text' ? 'edit' : 'view');
  const fontSize = node.docFontSize ?? 13;
  const codeLang = node.codeLanguage ?? 'typescript';
  const wrapText = node.wrapText ?? (nodeType !== 'code');

  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editingTitleVal, setEditingTitleVal] = useState(node.title);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [showReplace, setShowReplace] = useState(false);
  const [replaceVal, setReplaceVal] = useState('');
  const [replaceStatus, setReplaceStatus] = useState<string | null>(null);
  const [formatError, setFormatError] = useState<string | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const theme = COLOR_MAP[node.color] || COLOR_MAP.indigo;

  const stats = useMemo(() => {
    const lines = content ? content.split(/\r?\n/).length : 0;
    const words = content.trim() ? content.trim().split(/\s+/).length : 0;
    const chars = content.length;
    return { lines, words, chars };
  }, [content]);

  const matchCount = useMemo(() => {
    const q = node.searchQuery.trim();
    if (!q) return 0;
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return (content.match(new RegExp(escaped, 'gi')) || []).length;
  }, [content, node.searchQuery]);

  const handleSaveTitle = () => {
    setIsEditingTitle(false);
    if (editingTitleVal.trim() && editingTitleVal !== node.title) {
      onUpdate({ title: editingTitleVal.trim() });
    } else {
      setEditingTitleVal(node.title);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleDownload = () => {
    const ext =
      nodeType === 'markdown'
        ? 'md'
        : nodeType === 'code'
          ? getExtensionForLanguage(codeLang)
          : 'txt';
    const mime =
      nodeType === 'markdown'
        ? 'text/markdown;charset=utf-8;'
        : 'text/plain;charset=utf-8;';
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${node.title.replace(/\s+/g, '_')}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleReplaceAll = () => {
    const q = node.searchQuery;
    if (!q) return;
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'gi');
    const matches = content.match(regex);
    const count = matches ? matches.length : 0;
    if (count > 0) {
      onUpdate({ content: content.replace(regex, replaceVal) });
    }
    setReplaceStatus(`Replaced ${count}`);
    setTimeout(() => setReplaceStatus(null), 2000);
  };

  const handleFormatJson = () => {
    try {
      const formatted = JSON.stringify(JSON.parse(content), null, 2);
      onUpdate({ content: formatted });
      setFormatError(null);
    } catch {
      setFormatError('Invalid JSON');
      setTimeout(() => setFormatError(null), 2000);
    }
  };

  const insertMarkdownSnippet = (before: string, after = '', placeholder = 'text') => {
    const el = textareaRef.current;
    if (!el) {
      onUpdate({ content: content + before + placeholder + after });
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = content.slice(start, end) || placeholder;
    const next = content.slice(0, start) + before + selected + after + content.slice(end);
    onUpdate({ content: next });
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + selected.length);
    }, 0);
  };

  const handleStartResize = (e: React.MouseEvent) => {
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    const startW = node.width;
    const startH = node.height;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const deltaX = (moveEvent.clientX - startX) / zoom;
      const deltaY = (moveEvent.clientY - startY) / zoom;
      onUpdate({
        width: Math.max(340, Math.round(startW + deltaX)),
        height: Math.max(240, Math.round(startH + deltaY)),
      });
    };

    const handleMouseUp = () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  const HeaderIcon =
    nodeType === 'markdown' ? BookOpen : nodeType === 'code' ? FileCode : FileText;

  const badgeLabel =
    nodeType === 'markdown'
      ? 'MD'
      : nodeType === 'code'
        ? codeLang.toUpperCase()
        : 'TXT';

  const lines = useMemo(() => content.replace(/\r\n/g, '\n').split('\n'), [content]);

  return (
    <div
      onClick={onSelect}
      onWheel={(e) => e.stopPropagation()}
      style={{
        transform: `translate(${node.x}px, ${node.y}px)`,
        width: `${node.width}px`,
        height: node.isMinimized ? 'auto' : `${node.height}px`,
      }}
      className={`absolute top-0 left-0 flex flex-col rounded-2xl bg-white dark:bg-slate-900 shadow-2xl border transition-shadow duration-150 group/card ${
        isSelected
          ? 'ring-2 ring-indigo-500 border-indigo-400 dark:border-indigo-500 shadow-indigo-500/20 z-20'
          : `${theme.border} hover:shadow-xl z-10`
      }`}
    >
      {/* 4 Connection Ports */}
      {onStartConnecting && (
        <>
          <div
            onMouseDown={(e) => onStartConnecting(node.id, 'top', e)}
            className="absolute -top-2 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-white dark:bg-slate-800 border-2 border-indigo-500 shadow-md cursor-crosshair opacity-0 group-hover/card:opacity-100 hover:scale-125 transition-all z-40"
            title="Drag to connect from Top port"
          />
          <div
            onMouseDown={(e) => onStartConnecting(node.id, 'right', e)}
            className="absolute -right-2 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-white dark:bg-slate-800 border-2 border-indigo-500 shadow-md cursor-crosshair opacity-0 group-hover/card:opacity-100 hover:scale-125 transition-all z-40"
            title="Drag to connect from Right port"
          />
          <div
            onMouseDown={(e) => onStartConnecting(node.id, 'bottom', e)}
            className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-white dark:bg-slate-800 border-2 border-indigo-500 shadow-md cursor-crosshair opacity-0 group-hover/card:opacity-100 hover:scale-125 transition-all z-40"
            title="Drag to connect from Bottom port"
          />
          <div
            onMouseDown={(e) => onStartConnecting(node.id, 'left', e)}
            className="absolute -left-2 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-white dark:bg-slate-800 border-2 border-indigo-500 shadow-md cursor-crosshair opacity-0 group-hover/card:opacity-100 hover:scale-125 transition-all z-40"
            title="Drag to connect from Left port"
          />
        </>
      )}

      {/* Card Header */}
      <div
        onMouseDown={onStartDrag}
        className={`px-4 py-3 flex items-center justify-between text-white cursor-grab active:cursor-grabbing rounded-t-2xl ${
          node.isMinimized ? 'rounded-b-2xl' : ''
        } ${theme.banner} transition-colors`}
      >
        <div className="flex items-center gap-2.5 overflow-hidden flex-1 mr-2">
          <HeaderIcon className="w-4 h-4 shrink-0 text-white/90" />
          {isEditingTitle ? (
            <input
              type="text"
              autoFocus
              value={editingTitleVal}
              onChange={(e) => setEditingTitleVal(e.target.value)}
              onBlur={handleSaveTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSaveTitle();
                if (e.key === 'Escape') {
                  setIsEditingTitle(false);
                  setEditingTitleVal(node.title);
                }
              }}
              className="bg-black/30 text-white px-2 py-0.5 rounded text-sm font-semibold outline-none border border-white/40 w-full"
            />
          ) : (
            <span
              onDoubleClick={() => setIsEditingTitle(true)}
              className="font-semibold text-sm truncate cursor-pointer hover:underline decoration-white/40 underline-offset-2"
              title="Double click to rename"
            >
              {node.title}
            </span>
          )}

          <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/20 text-white shrink-0 font-semibold uppercase tracking-wide">
            {badgeLabel}
          </span>
        </div>

        {/* Header Actions */}
        <div className="flex items-center gap-1 shrink-0" onMouseDown={(e) => e.stopPropagation()}>
          {/* View / Split / Edit Mode Switcher */}
          <div className="flex items-center bg-black/20 rounded-lg p-0.5 mr-1">
            <button
              onClick={() => onUpdate({ docViewMode: 'view' })}
              className={`px-1.5 py-1 rounded text-[11px] flex items-center gap-1 transition-colors ${
                viewMode === 'view' ? 'bg-white/25 text-white font-semibold' : 'text-white/75 hover:text-white'
              }`}
              title="View mode"
              aria-label="View mode"
            >
              <Eye className="w-3 h-3" />
            </button>
            {nodeType === 'markdown' && (
              <button
                onClick={() => onUpdate({ docViewMode: 'split' })}
                className={`px-1.5 py-1 rounded text-[11px] flex items-center gap-1 transition-colors ${
                  viewMode === 'split' ? 'bg-white/25 text-white font-semibold' : 'text-white/75 hover:text-white'
                }`}
                title="Split view (Edit + Preview)"
                aria-label="Split view"
              >
                <Columns2 className="w-3 h-3" />
              </button>
            )}
            <button
              onClick={() => onUpdate({ docViewMode: 'edit' })}
              className={`px-1.5 py-1 rounded text-[11px] flex items-center gap-1 transition-colors ${
                viewMode === 'edit' ? 'bg-white/25 text-white font-semibold' : 'text-white/75 hover:text-white'
              }`}
              title="Edit mode"
              aria-label="Edit mode"
            >
              <Pencil className="w-3 h-3" />
            </button>
          </div>

          <button
            onClick={() => setShowSearch(!showSearch)}
            className={`p-1.5 rounded-lg hover:bg-white/20 transition-colors ${
              showSearch ? 'bg-white/30 text-white' : 'text-white/80'
            }`}
            title="Find & Replace"
            aria-label="Find and Replace"
          >
            <Search className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={handleCopy}
            className="p-1.5 rounded-lg hover:bg-white/20 text-white/80 hover:text-white transition-colors"
            title="Copy content"
            aria-label="Copy content"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
          </button>

          <button
            onClick={handleDownload}
            className="p-1.5 rounded-lg hover:bg-white/20 text-white/80 hover:text-white transition-colors"
            title="Download file"
            aria-label="Download file"
          >
            <Download className="w-3.5 h-3.5" />
          </button>

          <div className="relative">
            <button
              onClick={() => setShowColorPicker(!showColorPicker)}
              className="p-1.5 rounded-lg hover:bg-white/20 text-white/80 hover:text-white transition-colors"
              title="Change card color"
            >
              <Palette className="w-3.5 h-3.5" />
            </button>
            {showColorPicker && (
              <div className="absolute right-0 top-8 z-50 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 p-2 flex gap-1.5">
                {(Object.keys(COLOR_MAP) as (keyof typeof COLOR_MAP)[]).map((c) => (
                  <button
                    key={c}
                    onClick={() => {
                      onUpdate({ color: c });
                      setShowColorPicker(false);
                    }}
                    style={{ backgroundColor: COLOR_MAP[c].accent }}
                    className={`w-5 h-5 rounded-full border-2 transition-transform hover:scale-110 ${
                      node.color === c ? 'border-white ring-2 ring-slate-400' : 'border-transparent'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>

          <button
            onClick={onDuplicate}
            className="p-1.5 rounded-lg hover:bg-white/20 text-white/80 hover:text-white transition-colors"
            title="Duplicate card"
            aria-label="Duplicate card"
          >
            <CopyPlus className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => onUpdate({ isMinimized: !node.isMinimized })}
            className="p-1.5 rounded-lg hover:bg-white/20 text-white/80 hover:text-white transition-colors"
            title={node.isMinimized ? 'Expand' : 'Minimize'}
          >
            {node.isMinimized ? <Maximize2 className="w-3.5 h-3.5" /> : <Minimize2 className="w-3.5 h-3.5" />}
          </button>

          <button
            onClick={onDelete}
            className="p-1.5 rounded-lg hover:bg-red-500/80 text-white/80 hover:text-white transition-colors"
            title="Delete card"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Body */}
      {!node.isMinimized && (
        <div className="flex-1 flex flex-col min-h-0 bg-white dark:bg-slate-900 rounded-b-2xl overflow-hidden">
          {/* Find & Replace Bar */}
          {showSearch && (
            <div className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 shrink-0">
              <div className="px-3 py-2 flex items-center gap-2">
                <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <input
                  type="text"
                  placeholder="Find text..."
                  value={node.searchQuery}
                  onChange={(e) => onUpdate({ searchQuery: e.target.value })}
                  className="bg-transparent text-xs w-full text-slate-700 dark:text-slate-200 outline-none"
                />
                {node.searchQuery && (
                  <span className="text-[10px] text-slate-400 shrink-0">
                    {matchCount} match{matchCount === 1 ? '' : 'es'}
                  </span>
                )}
                <button
                  onClick={() => setShowReplace(!showReplace)}
                  className={`text-[10px] px-1.5 py-0.5 rounded flex items-center gap-1 shrink-0 ${
                    showReplace
                      ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-300'
                      : 'bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Replace className="w-3 h-3" />
                  <span>Replace</span>
                </button>
                {node.searchQuery && (
                  <button
                    onClick={() => onUpdate({ searchQuery: '' })}
                    className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300"
                  >
                    Clear
                  </button>
                )}
              </div>
              {showReplace && (
                <div className="px-3 pb-2 pt-1.5 flex items-center gap-2 border-t border-slate-200/60 dark:border-slate-700/60">
                  <Replace className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                  <input
                    type="text"
                    placeholder="Replace with..."
                    value={replaceVal}
                    onChange={(e) => setReplaceVal(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleReplaceAll();
                    }}
                    className="bg-white dark:bg-slate-900 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs w-full text-slate-700 dark:text-slate-200 outline-none"
                  />
                  {replaceStatus && (
                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400 shrink-0">
                      {replaceStatus}
                    </span>
                  )}
                  <button
                    onClick={handleReplaceAll}
                    disabled={!node.searchQuery}
                    className="text-[11px] px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white font-medium shrink-0"
                  >
                    Replace All
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Markdown Formatting Toolbar (when editing markdown) */}
          {nodeType === 'markdown' && (viewMode === 'edit' || viewMode === 'split') && (
            <div className="px-3 py-1.5 bg-slate-50 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1 flex-wrap shrink-0">
              <button
                type="button"
                onClick={() => insertMarkdownSnippet('**', '**', 'bold')}
                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
                title="Bold"
              >
                <Bold className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => insertMarkdownSnippet('*', '*', 'italic')}
                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
                title="Italic"
              >
                <Italic className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => insertMarkdownSnippet('\n# ', '', 'Heading')}
                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
                title="Heading"
              >
                <Heading1 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => insertMarkdownSnippet('`', '`', 'code')}
                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
                title="Inline Code"
              >
                <Code className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => insertMarkdownSnippet('\n- ', '', 'List item')}
                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
                title="Bullet List"
              >
                <List className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => insertMarkdownSnippet('\n> ', '', 'Quote')}
                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
                title="Blockquote"
              >
                <Quote className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => insertMarkdownSnippet('[', '](https://example.com)', 'link text')}
                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
                title="Link"
              >
                <LinkIcon className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  insertMarkdownSnippet(
                    '\n| Column 1 | Column 2 |\n| --- | --- |\n| Value 1 | Value 2 |\n',
                    '',
                    ''
                  )
                }
                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
                title="Insert Table"
              >
                <TableIcon className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Code Language Bar (when nodeType is code) */}
          {nodeType === 'code' && (
            <div className="px-3 py-1.5 bg-slate-50 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2">
                <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">
                  Lang:
                </span>
                <select
                  value={codeLang}
                  onChange={(e) => onUpdate({ codeLanguage: e.target.value })}
                  aria-label="Code language"
                  className="px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 outline-none"
                >
                  {CODE_LANGUAGES.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                {formatError && (
                  <span className="text-[10px] text-rose-500 font-medium">{formatError}</span>
                )}
                {codeLang === 'json' && (
                  <button
                    onClick={handleFormatJson}
                    className="flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-[11px] font-medium"
                  >
                    <Wand2 className="w-3 h-3" />
                    <span>Format JSON</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Content Area */}
          <div className="flex-1 min-h-0 flex overflow-hidden">
            {/* Editor pane */}
            {(viewMode === 'edit' || viewMode === 'split') && (
              <div
                className={`flex-1 flex min-h-0 overflow-auto ${
                  viewMode === 'split' ? 'border-r border-slate-200 dark:border-slate-800' : ''
                }`}
                data-scrollable="true"
              >
                {nodeType === 'code' && (
                  <div
                    style={{ fontSize: `${fontSize}px` }}
                    className="py-3 px-2.5 text-right font-mono text-slate-400 dark:text-slate-600 bg-slate-50/70 dark:bg-slate-950/50 border-r border-slate-100 dark:border-slate-800 select-none leading-relaxed shrink-0"
                  >
                    {lines.map((_, idx) => (
                      <div key={idx}>{idx + 1}</div>
                    ))}
                  </div>
                )}
                <textarea
                  ref={textareaRef}
                  value={content}
                  onChange={(e) => onUpdate({ content: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === 'Tab' && nodeType === 'code') {
                      e.preventDefault();
                      const el = e.currentTarget;
                      const start = el.selectionStart;
                      const end = el.selectionEnd;
                      const next = content.slice(0, start) + '  ' + content.slice(end);
                      onUpdate({ content: next });
                      setTimeout(() => {
                        el.selectionStart = el.selectionEnd = start + 2;
                      }, 0);
                    }
                  }}
                  spellCheck={nodeType !== 'code'}
                  style={{ fontSize: `${fontSize}px` }}
                  placeholder={
                    nodeType === 'markdown'
                      ? 'Write or paste Markdown here...'
                      : nodeType === 'code'
                        ? 'Write or paste code here...'
                        : 'Write or paste plain text here...'
                  }
                  className={`w-full h-full p-3 bg-transparent text-slate-800 dark:text-slate-200 outline-none resize-none leading-relaxed ${
                    nodeType === 'code' || node.docMono ? 'font-mono' : 'font-sans'
                  } ${wrapText ? 'whitespace-pre-wrap' : 'whitespace-pre overflow-x-auto'}`}
                />
              </div>
            )}

            {/* Viewer pane */}
            {(viewMode === 'view' || viewMode === 'split') && (
              <div
                data-scrollable="true"
                style={{ fontSize: `${fontSize}px` }}
                className="flex-1 min-h-0 overflow-auto p-4 text-slate-700 dark:text-slate-300"
              >
                {nodeType === 'markdown' ? (
                  <div className="prose-sm max-w-none">{renderMarkdown(content)}</div>
                ) : nodeType === 'code' ? (
                  <div className="font-mono leading-relaxed">
                    {lines.map((line, idx) => (
                      <div
                        key={idx}
                        className={`flex gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 px-1 rounded ${
                          node.searchQuery &&
                          line.toLowerCase().includes(node.searchQuery.toLowerCase())
                            ? 'bg-amber-100/70 dark:bg-amber-900/30'
                            : ''
                        }`}
                      >
                        <span className="w-8 text-right text-slate-400 dark:text-slate-600 select-none shrink-0">
                          {idx + 1}
                        </span>
                        <span className={wrapText ? 'whitespace-pre-wrap break-words' : 'whitespace-pre'}>
                          {highlightCodeLine(line, codeLang)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div
                    className={`leading-relaxed ${node.docMono ? 'font-mono' : 'font-sans'} ${
                      wrapText ? 'whitespace-pre-wrap break-words' : 'whitespace-pre'
                    }`}
                  >
                    {content || (
                      <span className="text-slate-400 italic">Empty note — switch to Edit to type</span>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer Bar */}
          <div className="px-3 py-1.5 bg-slate-50 dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
            <div className="flex items-center gap-2">
              <button
                onClick={() => onUpdate({ wrapText: !wrapText })}
                aria-label="Toggle text wrapping"
                className={`flex items-center gap-1 px-2 py-0.5 rounded transition-colors ${
                  wrapText
                    ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-300'
                    : 'hover:bg-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <WrapText className="w-3 h-3" />
                <span>Wrap</span>
              </button>

              {nodeType === 'text' && (
                <button
                  onClick={() => onUpdate({ docMono: !node.docMono })}
                  className={`px-2 py-0.5 rounded font-mono transition-colors ${
                    node.docMono
                      ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-300'
                      : 'hover:bg-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  Mono
                </button>
              )}

              <div className="flex items-center gap-1 ml-1">
                <button
                  onClick={() => onUpdate({ docFontSize: Math.max(10, fontSize - 1) })}
                  aria-label="Decrease font size"
                  className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <span className="font-mono text-[10px] min-w-[26px] text-center">{fontSize}px</span>
                <button
                  onClick={() => onUpdate({ docFontSize: Math.min(24, fontSize + 1) })}
                  aria-label="Increase font size"
                  className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 text-[10px] font-mono text-slate-400">
              <span>{stats.lines}L</span>
              <span>·</span>
              <span>{stats.words}W</span>
              <span>·</span>
              <span>{stats.chars}C</span>
            </div>
          </div>
        </div>
      )}

      {/* Resize Handle */}
      {!node.isMinimized && (
        <div
          ref={undefined}
          onMouseDown={handleStartResize}
          className="absolute bottom-0 right-0 w-4 h-4 cursor-nwse-resize z-30 group-hover:bg-slate-300/60 dark:group-hover:bg-slate-600/60 rounded-tl transition-colors flex items-center justify-center"
          title="Drag to resize card"
        >
          <div className="w-1.5 h-1.5 border-r-2 border-b-2 border-slate-400" />
        </div>
      )}
    </div>
  );
};
