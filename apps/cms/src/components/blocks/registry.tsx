import type { ComponentType } from "react";
import { CardGrid } from "./CardGrid";
import type { BlockConfigs, BlockKey, BlockProps } from "./configs";
import { Hero } from "./Hero";

// Maps each block key to the component that renders it
// (docs/TYPED_CONFIG_PLAN.md §3). Typed from the configs: a block without
// a component, or a component whose props don't match its block's
// fields, doesn't compile.
export const blockRegistry: {
  [K in BlockKey]: ComponentType<BlockProps<BlockConfigs[K]>>;
} = {
  hero: Hero,
  "card-grid": CardGrid,
};
