// The block registry without React (docs/TYPED_CONFIG_PLAN.md §3): server
// code (validation, the page editor) reads blocks from here, and
// registry.tsx maps the same keys to components. Blocks come from block
// libraries (docs/BLOCK_LIBRARIES_PLAN.md §1), merged so no two share a key.

import { mergeConfigs } from "@custom-cms/blocks";
import { coreConfigs } from "@custom-cms/blocks-core";
import { gerardyabutConfigs } from "@custom-cms/blocks-gerardyabut";
import { terminalConfigs } from "@custom-cms/blocks-terminal";

export type { BlockConfig, BlockProps } from "./define";

export const blockConfigs = mergeConfigs(
  coreConfigs,
  gerardyabutConfigs,
  terminalConfigs,
);

export type BlockConfigs = typeof blockConfigs;
export type BlockKey = keyof BlockConfigs;

/** Narrows a stored Component.key to a registered block's key. */
export function isBlockKey(key: string): key is BlockKey {
  return Object.hasOwn(blockConfigs, key);
}
