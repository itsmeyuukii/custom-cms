// Block config shape (docs/TYPED_CONFIG_PLAN.md §3), from
// @custom-cms/blocks (docs/BLOCK_LIBRARIES_PLAN.md §1). BlockProps here is
// typed against the CMS's registry, for blocks that nest other blocks.

import type { BlockConfig } from "@custom-cms/blocks";
import type { DataOf } from "@/fields/infer";

export { defineBlock, type BlockConfig } from "@custom-cms/blocks";

/** A block's props, inferred from its fields. */
export type BlockProps<B extends BlockConfig> = DataOf<B["fields"]>;
