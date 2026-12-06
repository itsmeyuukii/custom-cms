import { defineBlock } from "@custom-cms/blocks";

export const hero = defineBlock({
  key: "hero",
  name: "Hero",
  description:
    "Large banner with heading, subtext, and a call-to-action button.",
  fields: [
    { name: "heading", type: "text", required: true },
    { name: "subheading", type: "text" },
    { name: "ctaLabel", type: "text", label: "CTA label" },
    // SECURITY_REVIEW #9: never a javascript: link (docs/URL_SAFETY_PLAN.md).
    {
      name: "ctaHref",
      type: "text",
      label: "CTA link",
      format: "link-url",
    },
  ],
});
