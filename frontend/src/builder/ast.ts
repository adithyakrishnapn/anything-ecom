import type { CSSProperties } from 'react';

export interface BuilderNode {
  id: string;
  /** Registered component name, e.g. 'HeroBanner', 'ProductGrid', 'Heading' */
  type: string;
  /** Human-readable label shown in the Layer Tree */
  label?: string;
  props: Record<string, unknown>;
  styles?: CSSProperties;
  children?: BuilderNode[];
  hidden?: boolean;
}

export interface PageDocument {
  id: string;
  storeSlug: string;
  pageSlug: string;
  title: string;
  root: BuilderNode;
  updatedAt: string;
}

export function createNodeId(prefix = 'node'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

/** Immutable tree helpers for the visual editor */
export function findNodeById(node: BuilderNode, id: string): BuilderNode | null {
  if (node.id === id) return node;
  for (const child of node.children ?? []) {
    const found = findNodeById(child, id);
    if (found) return found;
  }
  return null;
}

export function updateNodeById(
  node: BuilderNode,
  id: string,
  updater: (target: BuilderNode) => BuilderNode
): BuilderNode {
  if (node.id === id) {
    return updater(node);
  }
  if (!node.children?.length) return node;
  let changed = false;
  const nextChildren = node.children.map((child) => {
    const updated = updateNodeById(child, id, updater);
    if (updated !== child) changed = true;
    return updated;
  });
  return changed ? { ...node, children: nextChildren } : node;
}

export function insertChildNode(
  root: BuilderNode,
  parentId: string,
  newNode: BuilderNode,
  index?: number
): BuilderNode {
  return updateNodeById(root, parentId, (parent) => {
    const children = [...(parent.children ?? [])];
    const insertAt = index === undefined ? children.length : Math.max(0, Math.min(index, children.length));
    children.splice(insertAt, 0, newNode);
    return { ...parent, children };
  });
}

export function removeNodeById(root: BuilderNode, targetId: string): BuilderNode {
  if (root.id === targetId || !root.children?.length) return root;
  const filtered = root.children
    .filter((child) => child.id !== targetId)
    .map((child) => removeNodeById(child, targetId));
  return { ...root, children: filtered };
}

export function moveNodeRelative(
  root: BuilderNode,
  targetId: string,
  direction: 'up' | 'down'
): BuilderNode {
  if (!root.children?.length) return root;
  const idx = root.children.findIndex((c) => c.id === targetId);
  if (idx !== -1) {
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= root.children.length) return root;
    const next = [...root.children];
    const [item] = next.splice(idx, 1);
    next.splice(swapIdx, 0, item);
    return { ...root, children: next };
  }
  return {
    ...root,
    children: root.children.map((c) => moveNodeRelative(c, targetId, direction)),
  };
}

export function cloneNodeWithNewIds(node: BuilderNode): BuilderNode {
  return {
    ...node,
    id: createNodeId(node.type.toLowerCase()),
    children: node.children?.map(cloneNodeWithNewIds),
  };
}

export function isDescendantNode(root: BuilderNode, ancestorId: string, candidateId: string): boolean {
  if (ancestorId === candidateId) return true;
  const ancestor = findNodeById(root, ancestorId);
  if (!ancestor) return false;
  return Boolean(findNodeById(ancestor, candidateId));
}

function insertAtRelativePosition(
  root: BuilderNode,
  nodeToInsert: BuilderNode,
  targetId: string,
  position: 'before' | 'after' | 'inside'
): BuilderNode {
  if (position === 'inside') {
    return insertChildNode(root, targetId, nodeToInsert);
  }
  if (!root.children?.length) return root;

  const idx = root.children.findIndex((c) => c.id === targetId);
  if (idx !== -1) {
    const next = [...root.children];
    const insertIdx = position === 'before' ? idx : idx + 1;
    next.splice(insertIdx, 0, nodeToInsert);
    return { ...root, children: next };
  }

  let changed = false;
  const nextChildren = root.children.map((child) => {
    const updated = insertAtRelativePosition(child, nodeToInsert, targetId, position);
    if (updated !== child) changed = true;
    return updated;
  });
  return changed ? { ...root, children: nextChildren } : root;
}

export function insertNodeAtTarget(
  root: BuilderNode,
  newNode: BuilderNode,
  targetId: string,
  position: 'before' | 'after' | 'inside'
): BuilderNode {
  if (targetId === root.id && position !== 'inside') {
    return insertChildNode(root, root.id, newNode);
  }
  return insertAtRelativePosition(root, newNode, targetId, position);
}

export function moveNodeToTarget(
  root: BuilderNode,
  sourceId: string,
  targetId: string,
  position: 'before' | 'after' | 'inside'
): BuilderNode {
  if (sourceId === root.id || sourceId === targetId) return root;
  if (isDescendantNode(root, sourceId, targetId)) return root;

  const sourceNode = findNodeById(root, sourceId);
  if (!sourceNode) return root;

  const withoutSource = removeNodeById(root, sourceId);
  return insertNodeAtTarget(withoutSource, sourceNode, targetId, position);
}
