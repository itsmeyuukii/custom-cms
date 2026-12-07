// A site's settings fields (docs/SEO_PLAN.md §2): the ones its config
// declares, then the SEO defaults every site has. Apart from ./settings.ts
// so src/lib/references.ts can read them without an import cycle.

import type { Field } from "@/fields/types";
import type { SiteConfig } from "./define";

/** Site-wide SEO defaults (docs/SEO_PLAN.md §2), on every site. */
export const siteSeoFields = [
  {
    name: "seoTitleTemplate",
    type: "text",
    label: "Title pattern",
    admin: {
      description:
        "How page titles show in search results and browser tabs. %s is the page's title, e.g. %s | Gerard Yabut.",
    },
  },
  {
    name: "seoDefaultDesc",
    type: "textarea",
    label: "Default description",
    admin: { description: "For pages without a description of their own." },
  },
  {
    name: "seoDefaultImage",
    type: "upload",
    label: "Default share image",
    admin: {
      description:
        "Shown when a page without its own share image is shared. 1200 × 630 works everywhere.",
    },
  },
] as const satisfies readonly Field[];

/** Every settings field of the site: its own, then the SEO defaults. */
export function settingsFields(site: SiteConfig): Field[] {
  return [...(site.settings ?? []), ...siteSeoFields];
}
