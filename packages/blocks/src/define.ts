// Block and library shapes (docs/TYPED_CONFIG_PLAN.md §3,
// docs/BLOCK_LIBRARIES_PLAN.md §1). A block is declared with the same
// field config as a collection, and that config is the only copy of its
// shape: props, validation and its admin form all come from it. A library
// groups blocks with their components; apps merge the libraries they use.

import type { ReactNode } from "react";
import type { Field } from "./fields";
import type { DataOf } from "./infer";
import type { ResolvedProps } from "./resolved";

export interface BlockConfig {
  key: string; // matches Component.key in the database
  name: string;
  description?: string;
  fields: readonly Field[];
}

/**
 * Declares a block. An identity function: the `const` type parameter
 * keeps the literal config, so BlockProps can read it.
 */
export function defineBlock<const B extends BlockConfig>(config: B): B {
  return config;
}

/** A block's props, inferred from its fields. */
export type BlockProps<B extends BlockConfig> = DataOf<B["fields"]>;

/** A block's component: a function (or async Server) component. */
export type BlockComponent<P> = (props: P) => ReactNode | Promise<ReactNode>;

/**
 * One component per block, its props typed from the block's config with
 * references resolved (./resolved.ts). `T` names the shapes of the
 * collections the library's blocks relate to.
 */
export type BlockComponents<
  C extends Record<string, BlockConfig>,
  T = object,
> = {
  [K in keyof C]: BlockComponent<ResolvedProps<C[K], T>>;
};

export interface BlockLibrary<
  C extends Record<string, BlockConfig>,
  T = object,
> {
  name: string;
  configs: C;
  /** One per block, typed from its config: a mismatch doesn't compile. */
  components: BlockComponents<C, T>;
  keys: (keyof C & string)[];
}

export function defineLibrary<
  const C extends Record<string, BlockConfig>,
  T = object,
>(library: Omit<BlockLibrary<C, T>, "keys">): BlockLibrary<C, T> {
  return { ...library, keys: keysOf(library.configs) };
}

/** A config map's keys, typed: what a site's `blocks` list is built from. */
export function keysOf<C extends Record<string, BlockConfig>>(
  configs: C,
): (keyof C & string)[] {
  return Object.keys(configs) as (keyof C & string)[];
}

type Merged<Cs extends readonly Record<string, BlockConfig>[]> = Cs extends [
  infer First,
  ...infer Rest extends Record<string, BlockConfig>[],
]
  ? First & Merged<Rest>
  : unknown;

/**
 * Merges libraries' configs into one map. Throws on a key two libraries
 * share: stored blocks name their component by key alone.
 */
export function mergeConfigs<
  const Cs extends readonly Record<string, BlockConfig>[],
>(...configs: Cs): { [K in keyof Merged<[...Cs]>]: Merged<[...Cs]>[K] } {
  const merged: Record<string, BlockConfig> = {};
  for (const map of configs) {
    for (const [key, config] of Object.entries(map)) {
      if (Object.hasOwn(merged, key)) {
        throw new Error(`Block key "${key}" is in more than one library`);
      }
      merged[key] = config;
    }
  }
  return merged as { [K in keyof Merged<[...Cs]>]: Merged<[...Cs]>[K] };
}
