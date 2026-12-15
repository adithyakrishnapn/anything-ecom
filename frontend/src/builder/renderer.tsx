'use client';

import React from 'react';
import type { BuilderNode } from './ast';
import { ensureComponentsRegistered } from './components/registerAll';
import { getRegisteredComponent } from './registry';

interface NodeRendererProps {
  node: BuilderNode;
  editable?: boolean;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  dataContext?: Record<string, unknown>;
  showSelectionLabel?: boolean;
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
    return element;
  }

  const isSelected = selectedId === node.id;

  return (
    <div
      data-node-id={node.id}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onSelect?.(node.id);
      }}
      className={`relative transition-shadow ${
        isSelected
          ? 'ring-2 ring-blue-500 ring-offset-1'
          : 'hover:ring-1 hover:ring-blue-400/70'
      }`}
      style={{ cursor: 'pointer' }}
    >
      {isSelected && showSelectionLabel && (
        <span className="pointer-events-none absolute -top-5 left-0 z-20 rounded bg-blue-600 px-1.5 py-0.5 text-[10px] font-semibold text-white shadow">
          {node.label || meta.displayName}
        </span>
      )}
      {element}
    </div>
  );
}
