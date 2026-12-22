'use client';

import React from 'react';
import type { BuilderNode } from './ast';
import { ensureComponentsRegistered } from './components/registerAll';
import { getRegisteredComponent } from './registry';

export type DropPosition = 'before' | 'after' | 'inside';

export interface CanvasDragState {
  draggingId: string | null;
  targetId: string | null;
  position: DropPosition | null;
}

interface NodeRendererProps {
  node: BuilderNode;
  editable?: boolean;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  dataContext?: Record<string, unknown>;
  showSelectionLabel?: boolean;
  dragState?: CanvasDragState;
  recentlyMovedId?: string | null;
  onNodeDragStart?: (id: string, e: React.DragEvent) => void;
  onNodeDragOver?: (targetId: string, acceptsChildren: boolean, e: React.DragEvent) => void;
  onNodeDrop?: (targetId: string, acceptsChildren: boolean, e: React.DragEvent) => void;
  onNodeDragEnd?: () => void;
}

function resolveBindingValue(value: unknown, dataContext?: Record<string, unknown>): unknown {
  if (!dataContext || typeof value !== 'string' || !value.includes('{{')) {
    return value;
  }
  return value.replace(/\{\{\s*([^}]+)\s*\}\}/g, (match, rawPath: string) => {
    const parts = rawPath.trim().split('.');
    let curr: unknown = dataContext;
    for (const part of parts) {
      if (curr && typeof curr === 'object' && part in (curr as Record<string, unknown>)) {
        curr = (curr as Record<string, unknown>)[part];
      } else {
        return match;
      }
    }
    return curr === undefined || curr === null ? '' : String(curr);
  });
}

function resolveProps(
  props: Record<string, unknown>,
  dataContext?: Record<string, unknown>
): Record<string, unknown> {
  if (!dataContext) return props;
  const resolved: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(props)) {
    resolved[key] = resolveBindingValue(val, dataContext);
  }
  return resolved;
}

export function NodeRenderer({
  node,
  editable = false,
  selectedId = null,
  onSelect,
  dataContext,
  showSelectionLabel = true,
  dragState,
  recentlyMovedId = null,
  onNodeDragStart,
  onNodeDragOver,
  onNodeDrop,
  onNodeDragEnd,
}: NodeRendererProps) {
  ensureComponentsRegistered();

  if (node.hidden) {
    return null;
  }

  const meta = getRegisteredComponent(node.type);
  if (!meta) {
    return (
      <div className="border border-dashed border-red-400 bg-red-50 p-3 text-xs text-red-700">
        Unknown component: <code>{node.type}</code>
      </div>
    );
  }

  const Component = meta.component as React.ComponentType<Record<string, unknown>>;
  const resolvedProps = resolveProps(node.props, dataContext);
  const isRepeaterWithChildren = Boolean(meta.isRepeater && node.children?.length);

  const renderedChildren = isRepeaterWithChildren
    ? undefined
    : node.children?.map((child) => (
        <NodeRenderer
          key={child.id}
          node={child}
          editable={editable}
          selectedId={selectedId}
          onSelect={onSelect}
          dataContext={dataContext}
          showSelectionLabel={showSelectionLabel}
          dragState={dragState}
          recentlyMovedId={recentlyMovedId}
          onNodeDragStart={onNodeDragStart}
          onNodeDragOver={onNodeDragOver}
          onNodeDrop={onNodeDrop}
          onNodeDragEnd={onNodeDragEnd}
        />
      ));

  const renderItem = isRepeaterWithChildren
    ? (itemContext: Record<string, unknown>, index: number) =>
        node.children?.map((child) => (
          <NodeRenderer
            key={`${child.id}_${index}`}
            node={child}
            editable={editable}
            selectedId={selectedId}
            onSelect={onSelect}
            dataContext={{ ...dataContext, ...itemContext }}
            showSelectionLabel={showSelectionLabel && index === 0}
          />
        ))
    : undefined;

  const containerTypes = new Set(['Section', 'Container', 'Row', 'Column', 'Stack']);
  const rawHref = typeof resolvedProps.href === 'string' ? resolvedProps.href.trim() : '';
  const openInNewTab = Boolean(resolvedProps.openInNewTab);

  const element = (
    <Component
      {...resolvedProps}
      style={node.styles}
      {...(renderItem ? { renderItem } : {})}
    >
      {renderedChildren}
    </Component>
  );

  if (!editable) {
    if (rawHref && containerTypes.has(node.type) && node.id !== 'root_page') {
      return (
        <a
          href={rawHref}
          target={openInNewTab ? '_blank' : undefined}
          rel={openInNewTab ? 'noopener noreferrer' : undefined}
          style={{ display: 'contents', color: 'inherit', textDecoration: 'none' }}
        >
          {element}
        </a>
      );
    }
    return element;
  }

  const isSelected = selectedId === node.id;
  const isRoot = node.id === 'root_page';
  const acceptsChildren = Boolean(meta.acceptsChildren && !meta.isRepeater);
  const isDragging = dragState?.draggingId === node.id;
  const isDropTarget = dragState?.targetId === node.id;
  const dropPos = isDropTarget ? dragState?.position : null;
  const isJustMoved = recentlyMovedId === node.id;

  return (
    <div
      data-node-id={node.id}
      draggable={!isRoot}
      onDragStart={(e) => {
        if (isRoot) return;
        e.stopPropagation();
        onNodeDragStart?.(node.id, e);
      }}
      onDragOver={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onNodeDragOver?.(node.id, acceptsChildren, e);
      }}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onNodeDrop?.(node.id, acceptsChildren, e);
      }}
      onDragEnd={(e) => {
        e.stopPropagation();
        onNodeDragEnd?.();
      }}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onSelect?.(node.id);
      }}
      className={`relative transition-all duration-200 ${
        isDragging ? 'scale-[0.985] opacity-40' : 'opacity-100'
      } ${isJustMoved ? 'studio-node-enter' : ''} ${
        dropPos === 'inside'
          ? 'ring-2 ring-emerald-500 bg-emerald-500/5 studio-drop-pulse'
          : isSelected
            ? 'ring-2 ring-blue-500 ring-offset-1'
            : 'hover:ring-1 hover:ring-blue-400/70'
      }`}
      style={{ cursor: isRoot ? 'pointer' : 'grab' }}
    >
      {dropPos === 'before' && (
        <div className="pointer-events-none absolute -top-1 left-0 right-0 z-30 flex items-center">
          <span className="h-2.5 w-2.5 rounded-full bg-blue-500 shadow" />
          <div className="h-0.5 flex-1 rounded-full bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.9)]" />
        </div>
      )}

      {dropPos === 'inside' && (
        <span className="pointer-events-none absolute right-2 top-1.5 z-30 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white shadow">
          Drop inside {node.label || meta.displayName}
        </span>
      )}

      {isSelected && showSelectionLabel && (
        <span className="pointer-events-none absolute -top-5 left-0 z-20 inline-flex items-center gap-1 rounded bg-blue-600 px-1.5 py-0.5 text-[10px] font-semibold text-white shadow">
          <span>{node.label || meta.displayName}</span>
          {rawHref && <span className="opacity-80">· Linked</span>}
        </span>
      )}

      {element}

      {dropPos === 'after' && (
        <div className="pointer-events-none absolute -bottom-1 left-0 right-0 z-30 flex items-center">
          <span className="h-2.5 w-2.5 rounded-full bg-blue-500 shadow" />
          <div className="h-0.5 flex-1 rounded-full bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.9)]" />
        </div>
      )}
    </div>
  );
}
