'use client';

import React from 'react';
import { CSVNode } from '@/types';

interface CanvasMinimapProps {
  nodes: CSVNode[];
  selectedNodeId: string | null;
  pan: { x: number; y: number };
  zoom: number;
  onPanTo: (worldX: number, worldY: number) => void;
}

const ACCENT_HEX: Record<CSVNode['color'], string> = {
  indigo: '#6366f1',
  emerald: '#10b981',
  sky: '#0284c7',
  amber: '#d97706',
  rose: '#e11d48',
  purple: '#9333ea',
  slate: '#64748b',
};

export const CanvasMinimap: React.FC<CanvasMinimapProps> = ({
  nodes,
  selectedNodeId,
  pan,
  zoom,
  onPanTo,
}) => {
  if (nodes.length === 0) return null;

  const mapW = 168;
  const mapH = 112;
  const pad = 200;

  // Compute world bounding box covering all nodes and current viewport
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
  const viewLeft = -pan.x / zoom;
  const viewTop = -pan.y / zoom;
  const viewRight = viewLeft + vw / zoom;
  const viewBottom = viewTop + vh / zoom;

  let minX = viewLeft;
  let minY = viewTop;
  let maxX = viewRight;
  let maxY = viewBottom;

  for (const n of nodes) {
    const h = n.isMinimized ? 44 : n.height;
    minX = Math.min(minX, n.x);
    minY = Math.min(minY, n.y);
    maxX = Math.max(maxX, n.x + n.width);
    maxY = Math.max(maxY, n.y + h);
  }

  minX -= pad;
  minY -= pad;
  maxX += pad;
  maxY += pad;

  const worldW = Math.max(1, maxX - minX);
  const worldH = Math.max(1, maxY - minY);
  const scale = Math.min(mapW / worldW, mapH / worldH);

  const toMapX = (wx: number) => (wx - minX) * scale;
  const toMapY = (wy: number) => (wy - minY) * scale;

  const handleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const worldX = minX + mx / scale;
    const worldY = minY + my / scale;
    onPanTo(worldX, worldY);
  };

  return (
    <div
      onMouseDown={(e) => e.stopPropagation()}
      className="fixed bottom-[68px] right-4 z-40 rounded-xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md shadow-xl border border-slate-200/80 dark:border-slate-800/80 p-1.5 select-none hidden sm:block"
      title="Canvas Mini-Map (click to jump)"
    >
      <svg
        width={mapW}
        height={mapH}
        onClick={handleClick}
        className="cursor-pointer rounded-lg bg-slate-50/70 dark:bg-slate-950/60"
      >
        {nodes.map((n) => {
          const h = n.isMinimized ? 44 : n.height;
          return (
            <rect
              key={n.id}
              x={toMapX(n.x)}
              y={toMapY(n.y)}
              width={Math.max(4, n.width * scale)}
              height={Math.max(3, h * scale)}
              rx={2}
              fill={ACCENT_HEX[n.color] || '#6366f1'}
              fillOpacity={n.id === selectedNodeId ? 0.9 : 0.45}
              stroke={n.id === selectedNodeId ? '#ffffff' : 'none'}
              strokeWidth={1}
            />
          );
        })}

        {/* Current Viewport Frame */}
        <rect
          x={toMapX(viewLeft)}
          y={toMapY(viewTop)}
          width={Math.max(8, (viewRight - viewLeft) * scale)}
          height={Math.max(6, (viewBottom - viewTop) * scale)}
          fill="rgba(99, 102, 241, 0.08)"
          stroke="#6366f1"
          strokeWidth={1.2}
          rx={2}
        />
      </svg>
    </div>
  );
};
