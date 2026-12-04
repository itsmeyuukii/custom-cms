// Block config shape (docs/TYPED_CONFIG_PLAN.md §3). A block is declared
// with the same field config as a collection, and that config is the only
// copy of its shape: props, validation and (phase 5) its admin form all
// come from it. No React here, so server code can import configs freely.

import type { DataOf } from "@/fields/infer";
import type { Field } from "@/fields/types";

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
