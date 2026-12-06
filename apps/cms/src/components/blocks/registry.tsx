import { core } from "@custom-cms/blocks-core/components";
import type { BlockComponents } from "@custom-cms/blocks";
import type { BlockConfigs } from "./configs";

// Maps each block key to the component that renders it
// (docs/TYPED_CONFIG_PLAN.md §3), from the block libraries
// (docs/BLOCK_LIBRARIES_PLAN.md §1). Typed from the configs: a block
// without a component, or a component whose props don't match its block's
// fields, doesn't compile.
export const blockRegistry: BlockComponents<BlockConfigs> = {
  ...core.components,
};
