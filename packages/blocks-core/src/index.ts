// @custom-cms/blocks-core: the core block library's configs, without
// React (docs/BLOCK_LIBRARIES_PLAN.md §1). Server code (validation, the
// page editor) imports these; the components are at
// "@custom-cms/blocks-core/components".

import { keysOf } from "@custom-cms/blocks";
import { cardGrid } from "./card-grid.config";
import { hero } from "./hero.config";

export { cardGrid, hero };

// Keys predate libraries, so they have no prefix: stored blocks keep them.
export const coreConfigs = {
  hero,
  "card-grid": cardGrid,
} as const;

export const coreKeys = keysOf(coreConfigs);
