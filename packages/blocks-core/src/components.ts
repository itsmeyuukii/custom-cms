// The core library: its configs with their components
// (docs/BLOCK_LIBRARIES_PLAN.md §1).

import { defineLibrary } from "@custom-cms/blocks";
import { CardGrid } from "./CardGrid";
import { Hero } from "./Hero";
import { coreConfigs } from "./index";

export const core = defineLibrary({
  name: "Core",
  configs: coreConfigs,
  components: { hero: Hero, "card-grid": CardGrid },
});
