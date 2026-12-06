// Renders stored blocks with a registry of components
// (docs/BLOCK_LIBRARIES_PLAN.md §1). Each app passes the libraries it
// uses: the CMS for its preview, a site's frontend for the real page.

import type { BlockComponent } from "./define";

export type StoredBlock = {
  id: string;
  data: unknown;
  component: { key: string };
};

/**
 * Components by block key, each with its own props. `never` accepts any
 * component (props are contravariant); rendering casts once, below.
 */
export type ComponentRegistry = Readonly<Record<string, BlockComponent<never>>>;

export function BlockRenderer({
  blocks,
  registry,
}: {
  blocks: StoredBlock[];
  registry: ComponentRegistry;
}) {
  return (
    <>
      {blocks.map((block) => {
        const key = block.component.key;
        if (!Object.hasOwn(registry, key)) {
          if (process.env.NODE_ENV !== "production") {
            console.warn(`No block component registered for key "${key}"`);
          }
          return null;
        }
        // Validated against the block's config when it was written
        // (docs/TYPED_CONFIG_PLAN.md "Decisions"): the one read-side cast.
        const Component = registry[key] as BlockComponent<
          Record<string, unknown>
        >;
        return (
          <Component
            key={block.id}
            {...(block.data as Record<string, unknown>)}
          />
        );
      })}
    </>
  );
}
