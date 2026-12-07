// The SEO fields (docs/SEO_PLAN.md §1): the same five, with the same
// names, on pages (columns, src/sites/page-fields.ts) and on collections
// whose documents are pages of their own on a site (posts). A frontend
// builds its metadata from one shape, whichever it got. `as const` keeps
// the literal configs, so a collection spreading these infers their data.

import { DESC_LENGTH, TITLE_LENGTH } from "./search-preview";
import type { Field } from "./types";

export const seoFields = [
  {
    name: "seoTitle",
    type: "text",
    label: "SEO title",
    admin: {
      recommendedLength: TITLE_LENGTH,
      tab: "SEO",
      description:
        "For search results and the browser tab. Empty: the title is used.",
    },
  },
  {
    name: "seoDesc",
    type: "textarea",
    label: "SEO description",
    admin: {
      tab: "SEO",
      description: "A sentence or two for search results.",
      recommendedLength: DESC_LENGTH,
    },
  },
  {
    name: "seoImage",
    type: "upload",
    label: "Share image",
    admin: {
      tab: "SEO",
      description:
        "Shown when the link is shared. 1200 × 630 works everywhere. Empty: the site's default.",
    },
  },
  {
    name: "noindex",
    type: "boolean",
    label: "Hide from search engines",
    admin: { tab: "SEO" },
  },
  {
    name: "canonical",
    type: "text",
    label: "Canonical URL",
    format: "link-url",
    admin: {
      tab: "SEO",
      description: "Only if this content's main copy lives at another address.",
    },
  },
] as const satisfies readonly Field[];
