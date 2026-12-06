import { BlockRenderer as LibraryRenderer } from "@custom-cms/blocks/renderer";
import type { StoredBlock } from "@custom-cms/blocks/renderer";
import { blockRegistry } from "./registry";

/** Renders stored blocks with every block library the CMS has. */
export function BlockRenderer({ blocks }: { blocks: StoredBlock[] }) {
  return <LibraryRenderer blocks={blocks} registry={blockRegistry} />;
}
