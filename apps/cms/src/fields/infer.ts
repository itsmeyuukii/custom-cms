// Field config → data type (docs/TYPED_CONFIG_PLAN.md §1), typed against
// the CMS's block registry: a `blocks` field's items get each allowed
// block's props. The mapping lives in @custom-cms/blocks
// (docs/BLOCK_LIBRARIES_PLAN.md §1).

import type { DataOf as DataOfWith } from "@custom-cms/blocks";
import type { BlockConfigs } from "@/components/blocks/configs";
import type { Field } from "./types";

export type DataOf<Fs extends readonly Field[]> = DataOfWith<Fs, BlockConfigs>;
