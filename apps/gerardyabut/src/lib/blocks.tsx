import { core } from "@custom-cms/blocks-core/components";
import { gerardyabutBlocks } from "@custom-cms/blocks-gerardyabut/components";
import { terminalBlocks } from "@custom-cms/blocks-terminal/components";
import { BlockRenderer } from "@custom-cms/blocks/renderer";
import type { CmsPage } from "./cms";

// The block libraries this site uses (docs/BLOCK_LIBRARIES_PLAN.md §6),
// the same ones the CMS allows on it. An unknown key renders nothing.
const registry = {
  ...core.components,
  ...gerardyabutBlocks.components,
  ...terminalBlocks.components,
};

export function PageBlocks({ page }: { page: CmsPage }) {
  return <BlockRenderer blocks={page.blocks} registry={registry} />;
}
