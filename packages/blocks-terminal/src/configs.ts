// The terminal library's blocks (docs/TERMINAL_BLOCKS_PLAN.md §1): a
// portfolio in the look of a developer's operating system. Links are
// checked like every link field (SECURITY_REVIEW #9); images are uploads
// (#8).

import { defineBlock } from "@custom-cms/blocks";

/** The id a link like "#work" jumps to. Optional on every block. */
const anchor = {
  name: "anchor",
  type: "text",
  label: "Anchor (for #links)",
  maxLength: 40,
  admin: {
    description:
      "Letters, numbers and dashes, without the #. A link to #work jumps to the block whose anchor is work.",
    placeholder: "work",
  },
} as const;

/** Dark (the default) or light paper, per block. */
const scheme = {
  name: "scheme",
  type: "select",
  label: "Colours",
  options: [
    { label: "Dark", value: "dark" },
    { label: "Paper", value: "paper" },
  ],
  admin: { position: "sidebar" },
} as const;

/** The section's number, shown before its heading ("01 / About"). */
const index = {
  name: "index",
  type: "text",
  label: "Number",
  maxLength: 8,
  admin: {
    description: 'Shown before the heading, as in "01 / About".',
    placeholder: "01",
    width: "half",
  },
} as const;

export const boot = defineBlock({
  key: "terminal-boot",
  name: "Boot intro",
  description:
    "Lines that type themselves out, like a machine starting up. Visitors who prefer less motion see them at once.",
  fields: [
    anchor,
    scheme,
    {
      name: "prompt",
      type: "text",
      maxLength: 60,
      admin: { placeholder: "~/portfolio $" },
    },
    {
      name: "lines",
      type: "array",
      required: true,
      fields: [{ name: "text", type: "text", required: true, maxLength: 160 }],
    },
  ],
});

export const nav = defineBlock({
  key: "terminal-nav",
  name: "Section index",
  description:
    "A numbered row of links to the page's sections, kept at the top while scrolling.",
  fields: [
    scheme,
    {
      name: "items",
      type: "array",
      required: true,
      fields: [
        { name: "label", type: "text", required: true, maxLength: 40 },
        {
          name: "href",
          type: "text",
          label: "Link",
          required: true,
          format: "link-url",
          admin: { placeholder: "#work" },
        },
      ],
    },
  ],
});

export const profile = defineBlock({
  key: "terminal-profile",
  name: "Profile",
  description:
    "Who you are: name, role, a photo and a panel of facts (location, focus, status...).",
  fields: [
    anchor,
    scheme,
    { name: "name", type: "text", required: true, maxLength: 80 },
    { name: "role", type: "text", maxLength: 120 },
    { name: "summary", type: "textarea", maxLength: 600 },
    { name: "photo", type: "upload" },
    {
      name: "meta",
      type: "array",
      label: "Facts",
      admin: {
        description: 'Shown as key: value lines, like "location: Manila".',
      },
      fields: [
        {
          name: "key",
          type: "text",
          required: true,
          maxLength: 30,
          admin: { width: "half" },
        },
        {
          name: "value",
          type: "text",
          required: true,
          maxLength: 120,
          admin: { width: "half" },
        },
      ],
    },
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
  ],
});

const heading = {
  name: "heading",
  type: "text",
  required: true,
  maxLength: 80,
} as const;

export const bio = defineBlock({
  key: "terminal-bio",
  name: "Biography",
  description:
    "A few paragraphs about you. The first is shown a little larger.",
  fields: [
    anchor,
    scheme,
    index,
    heading,
    {
      name: "paragraphs",
      type: "array",
      fields: [
        { name: "text", type: "textarea", required: true, maxLength: 1200 },
      ],
    },
    { name: "signature", type: "text", maxLength: 80 },
  ],
});

export const principles = defineBlock({
  key: "terminal-principles",
  name: "Principles",
  description: "A numbered list of how you work.",
  fields: [
    anchor,
    scheme,
    index,
    heading,
    {
      name: "items",
      type: "array",
      label: "Principles",
      fields: [
        { name: "title", type: "text", required: true, maxLength: 80 },
        { name: "description", type: "textarea", maxLength: 400 },
      ],
    },
  ],
});

export const stats = defineBlock({
  key: "terminal-stats",
  name: "Stats grid",
  description: "Big numbers in a grid: years, projects, users...",
  fields: [
    anchor,
    scheme,
    index,
    { ...heading, required: false },
    {
      name: "stats",
      type: "array",
      fields: [
        {
          name: "value",
          type: "text",
          required: true,
          maxLength: 12,
          admin: { width: "half", placeholder: "6+" },
        },
        {
          name: "label",
          type: "text",
          required: true,
          maxLength: 40,
          admin: { width: "half", placeholder: "Years" },
        },
        { name: "note", type: "text", maxLength: 60 },
      ],
    },
  ],
});

export const timeline = defineBlock({
  key: "terminal-timeline",
  name: "Experience",
  description: "Roles over time, newest first.",
  fields: [
    anchor,
    scheme,
    index,
    heading,
    {
      name: "entries",
      type: "array",
      fields: [
        {
          name: "period",
          type: "text",
          required: true,
          maxLength: 40,
          admin: { width: "half", placeholder: "2023 — now" },
        },
        {
          name: "role",
          type: "text",
          required: true,
          maxLength: 80,
          admin: { width: "half" },
        },
        { name: "company", type: "text", maxLength: 80 },
        { name: "description", type: "textarea", maxLength: 600 },
        {
          name: "tags",
          type: "array",
          fields: [
            { name: "label", type: "text", required: true, maxLength: 30 },
          ],
        },
      ],
    },
  ],
});

export const projectArchive = defineBlock({
  key: "terminal-projects",
  name: "Project archive",
  description:
    "Projects you pick, numbered in your order, each with its year, tags and links (case study, live, GitHub).",
  fields: [
    anchor,
    scheme,
    index,
    heading,
    { name: "description", type: "textarea", maxLength: 400 },
    {
      name: "projects",
      type: "relationship",
      to: "projects",
      many: true,
      admin: {
        description:
          "Shown in this order. Unpublished or deleted projects are left out.",
      },
    },
  ],
});

export const openSource = defineBlock({
  key: "terminal-opensource",
  name: "Open source",
  description:
    "A few numbers and the repositories you want to show, typed in (not fetched from GitHub).",
  fields: [
    anchor,
    scheme,
    index,
    heading,
    {
      name: "stats",
      type: "array",
      fields: [
        {
          name: "value",
          type: "text",
          required: true,
          maxLength: 12,
          admin: { width: "half" },
        },
        {
          name: "label",
          type: "text",
          required: true,
          maxLength: 40,
          admin: { width: "half" },
        },
      ],
    },
    {
      name: "repos",
      type: "array",
      label: "Repositories",
      fields: [
        { name: "name", type: "text", required: true, maxLength: 60 },
        { name: "description", type: "textarea", maxLength: 300 },
        {
          name: "language",
          type: "text",
          maxLength: 30,
          admin: { width: "half" },
        },
        {
          name: "stars",
          type: "text",
          maxLength: 12,
          admin: { width: "half" },
        },
        { name: "href", type: "text", label: "Link", format: "link-url" },
      ],
    },
  ],
});

export const contact = defineBlock({
  key: "terminal-contact",
  name: "Contact",
  description:
    "Ways to reach you, one per row: email, socials, location. A row with a link is clickable.",
  fields: [
    anchor,
    scheme,
    index,
    heading,
    { name: "intro", type: "textarea", maxLength: 400 },
    {
      name: "rows",
      type: "array",
      fields: [
        {
          name: "label",
          type: "text",
          required: true,
          maxLength: 30,
          admin: { width: "half", placeholder: "email" },
        },
        {
          name: "value",
          type: "text",
          required: true,
          maxLength: 120,
          admin: { width: "half" },
        },
        {
          name: "href",
          type: "text",
          label: "Link",
          format: "link-url",
          admin: { placeholder: "mailto:you@example.com" },
        },
      ],
    },
  ],
});

export { anchor, index, scheme };
