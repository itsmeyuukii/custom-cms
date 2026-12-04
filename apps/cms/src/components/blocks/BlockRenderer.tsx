import type { ComponentType } from "react";
import {
  isBlockKey,
  type BlockConfigs,
  type BlockKey,
  type BlockProps,
} from "./configs";
import { blockRegistry } from "./registry";

type BlockWithComponent = {
  id: string;
  data: unknown;
  component: { key: string };
};

/**
 * Renders a stored block with its component. `data` was validated against
 * the block's config when it was written, so this holds the one read-side
 * cast (docs/TYPED_CONFIG_PLAN.md "Decisions").
 */
function renderBlock<K extends BlockKey>(key: K, id: string, data: unknown) {
  const Component: ComponentType<BlockProps<BlockConfigs[K]>> =
    blockRegistry[key];
  return <Component key={id} {...(data as BlockProps<BlockConfigs[K]>)} />;
}

export function BlockRenderer({ blocks }: { blocks: BlockWithComponent[] }) {
  return (
    <>
      {blocks.map((block) => {
        const key = block.component.key;
        if (!isBlockKey(key)) {
          if (process.env.NODE_ENV !== "production") {
            console.warn(`No block component registered for key "${key}"`);
          }
          return null;
        }
        return renderBlock(key, block.id, block.data);
      })}
    </>
  );
}
