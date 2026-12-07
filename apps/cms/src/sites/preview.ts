// Draft preview (docs/ADMIN_UI_PLAN.md §6): a page's newest draft is a
// Version snapshot, not Block rows, so the preview renders its blocks
// from the snapshot. Hidden blocks are left out, as on the live page.

export type PreviewBlock = {
  id: string;
  component: { key: string };
  data: unknown;
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** The visible blocks of a page snapshot, in the shape the renderer takes. */
export function snapshotBlocks(snapshot: unknown): PreviewBlock[] {
  if (!isObject(snapshot) || !Array.isArray(snapshot.blocks)) return [];
  const blocks: PreviewBlock[] = [];
  snapshot.blocks.forEach((block: unknown, index) => {
    if (!isObject(block) || typeof block.component !== "string") return;
    if (block.hidden === true) return;
    blocks.push({
      id: typeof block.id === "string" ? block.id : `draft-${index}`,
      component: { key: block.component },
      data: block.data,
    });
  });
  return blocks;
}
