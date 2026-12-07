// A page's edit form as field configs (docs/ADMIN_UI_PLAN.md §6), so it
// uses the same controls and layout as a collection document: Content
// (title, slug, blocks) and SEO tabs (docs/SEO_PLAN.md §1). Saved by
// savePage, not parseFormData: blocks are rows of their own
// (src/sites/page-save.ts).

import { seoFields } from "@/fields/seo";
import type { Field } from "@/fields/types";

export function pageFields(allowedBlocks: readonly string[]): Field[] {
  return [
    { name: "title", type: "text", required: true },
    {
      name: "slug",
      type: "text",
      required: true,
      admin: {
        description:
          "The page's address on the site: lowercase letters, numbers and dashes. The home page is home.",
      },
    },
    { name: "blocks", type: "blocks", allow: [...allowedBlocks] },
    ...seoFields,
  ];
}
