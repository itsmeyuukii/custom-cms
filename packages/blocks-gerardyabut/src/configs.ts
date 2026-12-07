// The gerardyabut library's blocks (docs/BLOCK_LIBRARIES_PLAN.md §3): the
// portfolio's sections, each editable in the CMS. Links are checked like
// every link field (SECURITY_REVIEW #9); images are uploads (#8).

import { defineBlock } from "@custom-cms/blocks";

/** The id a nav link like "#work" jumps to. Optional on every section. */
const anchor = {
  name: "anchor",
  type: "text",
  label: "Anchor (for #links)",
  maxLength: 40,
  admin: {
    description:
      "Letters, numbers and dashes, without the #. A nav link to #work jumps to the section whose anchor is work.",
    placeholder: "work",
  },
} as const;
const eyebrow = {
  name: "eyebrow",
  type: "text",
  label: "Small heading",
} as const;
const heading = { name: "heading", type: "text", required: true } as const;

export const hero = defineBlock({
  key: "gerardyabut-hero",
  name: "Portfolio Hero",
  description:
    "The opening banner: who you are, two buttons and a row of stats.",
  fields: [
    eyebrow,
    heading,
    { name: "primaryLabel", type: "text", label: "Main button label" },
    {
      name: "primaryHref",
      type: "text",
      label: "Main button link",
      format: "link-url",
    },
    { name: "secondaryLabel", type: "text", label: "Second button label" },
    {
      name: "secondaryHref",
      type: "text",
      label: "Second button link",
      format: "link-url",
    },
    {
      name: "stats",
      type: "array",
      fields: [
        { name: "value", type: "text", required: true },
        { name: "label", type: "text", required: true },
      ],
    },
  ],
});

export const projects = defineBlock({
  key: "gerardyabut-projects",
  name: "Portfolio Projects",
  description:
    "Projects you pick, in your order. The first one marked featured is shown large.",
  fields: [
    anchor,
    eyebrow,
    heading,
    { name: "description", type: "textarea" },
    { name: "linkLabel", type: "text", label: "Side link label" },
    {
      name: "linkHref",
      type: "text",
      label: "Side link",
      format: "link-url",
    },
    {
      name: "projects",
      type: "relationship",
      to: "projects",
      many: true,
      admin: {
        description:
          "Shown in this order. The first featured one is shown large, above the rest.",
      },
    },
  ],
});

export const services = defineBlock({
  key: "gerardyabut-services",
  name: "Portfolio Services",
  description: "A numbered list of what you offer.",
  fields: [
    anchor,
    eyebrow,
    heading,
    {
      name: "services",
      type: "array",
      fields: [
        { name: "title", type: "text", required: true },
        { name: "description", type: "textarea" },
      ],
    },
  ],
});

export const about = defineBlock({
  key: "gerardyabut-about",
  name: "Portfolio About",
  description: "A portrait beside a short introduction.",
  fields: [
    anchor,
    eyebrow,
    heading,
    { name: "body", type: "textarea" },
    { name: "image", type: "upload" },
  ],
});

export const contact = defineBlock({
  key: "gerardyabut-contact",
  name: "Portfolio Contact",
  description: "A closing call to action with one button.",
  fields: [
    anchor,
    eyebrow,
    heading,
    { name: "body", type: "textarea" },
    { name: "buttonLabel", type: "text", label: "Button label" },
    {
      name: "buttonHref",
      type: "text",
      label: "Button link",
      format: "link-url",
    },
  ],
});
