import { defineBlock } from "./define";

export const hero = defineBlock({
  key: "hero",
  name: "Hero",
  description:
    "Large banner with heading, subtext, and a call-to-action button.",
  fields: [
    { name: "heading", type: "text", required: true },
    { name: "subheading", type: "text" },
    { name: "ctaLabel", type: "text" },
    // SECURITY_REVIEW #9: never a javascript: link (docs/URL_SAFETY_PLAN.md).
    { name: "ctaHref", type: "text", format: "link-url" },
  ],
});
