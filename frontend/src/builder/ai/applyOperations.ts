import type { CSSProperties } from 'react';
import {
  createNodeId,
  findNodeById,
  insertChildNode,
  moveNodeRelative,
  removeNodeById,
  updateNodeById,
  type BuilderNode,
} from '../ast';
import { ensureComponentsRegistered } from '../components/registerAll';
import { getRegisteredComponent } from '../registry';

export type AiEditOperation =
  | {
      op: 'updateNode';
      id: string;
      label?: string;
      hidden?: boolean;
      props?: Record<string, unknown>;
      styles?: Record<string, string | number | undefined>;
    }
  | {
      op: 'insertNode';
      parentId: string;
      index?: number;
      node: BuilderNode;
    }
  | {
      op: 'removeNode';
      id: string;
    }
  | {
      op: 'moveNode';
      id: string;
      direction: 'up' | 'down';
    }
  | {
      op: 'replaceRoot';
      root: BuilderNode;
    };

export interface AiEditResponse {
  summary: string;
  operations: AiEditOperation[];
  mode?: 'openai' | 'gemini' | 'local-fallback';
}

function sanitizeInsertedTree(node: BuilderNode, existingRoot: BuilderNode): BuilderNode {
  const id = !node.id || findNodeById(existingRoot, node.id) ? createNodeId(node.type.toLowerCase()) : node.id;
  return {
    ...node,
    id,
    props: node.props ?? {},
    children: node.children?.map((child) => sanitizeInsertedTree(child, existingRoot)),
  };
}

export function applyAiOperations(
  root: BuilderNode,
  operations: AiEditOperation[]
): { nextRoot: BuilderNode; appliedCount: number; errors: string[] } {
  ensureComponentsRegistered();
  let current = root;
  let appliedCount = 0;
  const errors: string[] = [];

  for (const op of operations) {
    if (op.op === 'replaceRoot') {
      if (op.root && typeof op.root.type === 'string' && getRegisteredComponent(op.root.type)) {
        current = op.root;
        appliedCount++;
      } else {
        errors.push('replaceRoot had an invalid or unregistered root component.');
      }
      continue;
    }

    if (op.op === 'updateNode') {
      const target = findNodeById(current, op.id);
      if (!target) {
        errors.push(`Node "${op.id}" not found for updateNode.`);
        continue;
      }
      current = updateNodeById(current, op.id, (n) => ({
        ...n,
        label: op.label !== undefined ? op.label : n.label,
        hidden: op.hidden !== undefined ? op.hidden : n.hidden,
        props: op.props ? { ...n.props, ...op.props } : n.props,
        styles: op.styles
          ? ({ ...(n.styles ?? {}), ...op.styles } as CSSProperties)
          : n.styles,
      }));
      appliedCount++;
      continue;
    }

    if (op.op === 'insertNode') {
      const parent = findNodeById(current, op.parentId);
      if (!parent) {
        errors.push(`Parent "${op.parentId}" not found for insertNode.`);
        continue;
      }
      const meta = getRegisteredComponent(op.node?.type);
      if (!meta) {
        errors.push(`Unknown component type "${op.node?.type}" in insertNode.`);
        continue;
      }
      const cleanNode = sanitizeInsertedTree(op.node, current);
      current = insertChildNode(current, op.parentId, cleanNode, op.index);
      appliedCount++;
      continue;
    }

    if (op.op === 'removeNode') {
      if (op.id === current.id) {
        errors.push('Cannot remove root node.');
        continue;
      }
      if (!findNodeById(current, op.id)) {
        errors.push(`Node "${op.id}" not found for removeNode.`);
        continue;
      }
      current = removeNodeById(current, op.id);
      appliedCount++;
      continue;
    }

    if (op.op === 'moveNode') {
      if (!findNodeById(current, op.id)) {
        errors.push(`Node "${op.id}" not found for moveNode.`);
        continue;
      }
      current = moveNodeRelative(current, op.id, op.direction);
      appliedCount++;
    }
  }

  return { nextRoot: current, appliedCount, errors };
}
