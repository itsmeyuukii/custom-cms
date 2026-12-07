import type { BlockComponent } from "@custom-cms/blocks";
import { core } from "@custom-cms/blocks-core/components";
import { gerardyabutBlocks } from "@custom-cms/blocks-gerardyabut/components";
import { terminalBlocks } from "@custom-cms/blocks-terminal/components";
import type { BlockKey } from "./configs";

// Maps each block key to the component that renders it
// (docs/TYPED_CONFIG_PLAN.md §3), from the block libraries
// (docs/BLOCK_LIBRARIES_PLAN.md §1). Each library's defineLibrary checks
// its components' props against its configs; `satisfies` checks every
// block here has one.
export const blockRegistry = {
  ...core.components,
  ...gerardyabutBlocks.components,
  ...terminalBlocks.components,
} satisfies Record<BlockKey, BlockComponent<never>>;
