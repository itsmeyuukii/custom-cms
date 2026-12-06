import { coreKeys } from "@custom-cms/blocks-core";
import { gerardyabutKeys } from "@custom-cms/blocks-gerardyabut";
import { defineSite } from "./define";

// apps/gerardyabut. Was `my-portfolio` (site and app folder) until
// 2026-12-06; the 20261206015231_rename_site_gerardyabut migration
// renamed its stored row.

const link = [
  { name: "label", type: "text", required: true },
  { name: "href", type: "text", format: "link-url", required: true },
] as const;

export const gerardyabut = defineSite({
  slug: "gerardyabut",
  name: "Gerard Yabut",
  collections: ["posts", "categories", "projects"],
  // Both libraries, mixed on one page (docs/BLOCK_LIBRARIES_PLAN.md §1).
  blocks: [...coreKeys, ...gerardyabutKeys],
  // The nav and footer (docs/BLOCK_LIBRARIES_PLAN.md §2). Public.
  settings: [
    { name: "name", type: "text", required: true },
    { name: "role", type: "text" },
    { name: "location", type: "text" },
    { name: "email", type: "text", label: "Contact email" },
    { name: "navLinks", type: "array", label: "Nav links", fields: link },
    { name: "socials", type: "array", label: "Social links", fields: link },
  ],
});
