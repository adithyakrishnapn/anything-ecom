import type { CSSProperties, ComponentType, ReactNode } from 'react';

/**
 * Prop metadata inspired by Plasmic's `@plasmicapp/host` registerComponent API.
 */
export type PropControlType =
  | { type: 'string'; defaultValue?: string; displayName?: string }
  | { type: 'number'; defaultValue?: number; min?: number; max?: number; displayName?: string }
  | { type: 'boolean'; defaultValue?: boolean; displayName?: string }
  | { type: 'color'; defaultValue?: string; displayName?: string }
  | { type: 'choice'; options: string[]; defaultValue?: string; displayName?: string }
  | { type: 'imageUrl'; defaultValue?: string; displayName?: string };

export type ComponentCategory = 'Layout' | 'Typography' | 'Inputs' | 'Media' | 'Commerce';

export interface ComponentMeta<P = Record<string, unknown>> {
  name: string;
  displayName: string;
  category: ComponentCategory;
  acceptsChildren?: boolean;
  isRepeater?: boolean;
  props: Record<string, PropControlType>;
  defaultProps?: Partial<P>;
  defaultStyles?: CSSProperties;
  component: ComponentType<P & { children?: ReactNode }>;
}

const registry = new Map<string, ComponentMeta<any>>();

export function registerComponent<P extends Record<string, any>>(meta: ComponentMeta<P>): void {
  registry.set(meta.name, meta);
}

export function getRegisteredComponent(name: string): ComponentMeta<any> | undefined {
  return registry.get(name);
}

export function listRegisteredComponents(): ComponentMeta<any>[] {
  return Array.from(registry.values());
}

export function createDefaultProps(meta: ComponentMeta<any>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, spec] of Object.entries(meta.props)) {
    if (spec.defaultValue !== undefined) {
      result[key] = spec.defaultValue;
    }
  }
  return { ...result, ...(meta.defaultProps ?? {}) };
}
