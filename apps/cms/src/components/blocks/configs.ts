// The block registry without React (docs/TYPED_CONFIG_PLAN.md §3): server
// code (validation, the page editor) reads blocks from here, and
// registry.tsx maps the same keys to components.

import { cardGrid } from "./card-grid.config";
import { hero } from "./hero.config";

export type { BlockConfig, BlockProps } from "./define";

export const blockConfigs = {
  hero,
  "card-grid": cardGrid,
} as const;

export type BlockConfigs = typeof blockConfigs;
export type BlockKey = keyof BlockConfigs;

/** Narrows a stored Component.key to a registered block's key. */
export function isBlockKey(key: string): key is BlockKey {
  return Object.hasOwn(blockConfigs, key);
}
