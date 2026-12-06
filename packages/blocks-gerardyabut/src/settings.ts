// The portfolio's site-wide settings (docs/BLOCK_LIBRARIES_PLAN.md §2):
// the nav and footer details. Declared beside the library so the CMS's
// site config stores them and the frontend reads them as one type.
// Public: GET /api/v1/sites/gerardyabut returns them.

import type { DataOf, Field } from "@custom-cms/blocks";

const link = [
  { name: "label", type: "text", required: true },
  { name: "href", type: "text", format: "link-url", required: true },
] as const satisfies readonly Field[];

export const gerardyabutSettings = [
  { name: "name", type: "text", required: true },
  { name: "role", type: "text" },
  { name: "location", type: "text" },
  { name: "email", type: "text", label: "Contact email" },
  { name: "navLinks", type: "array", label: "Nav links", fields: link },
  { name: "socials", type: "array", label: "Social links", fields: link },
] as const satisfies readonly Field[];

/** The settings as stored and as the site API returns them. */
export type SiteSettings = DataOf<typeof gerardyabutSettings>;
