// Projects (docs/BLOCK_LIBRARIES_PLAN.md §4): the portfolio's work,
// edited once and shown by the gerardyabut library's Projects block. Its
// own projects:* permissions, added by the projects_permissions migration.

import { defineCollection } from "./types";

export const projects = defineCollection({
  slug: "projects",
  label: "Project",
  labelPlural: "Projects",
  slugField: "slug",
  titleField: "title",
  access: {
    read: "public",
    create: ["projects:create"],
    update: ["projects:edit"],
    delete: ["projects:delete"],
  },
  fields: [
    { name: "title", type: "text", required: true },
    {
      name: "slug",
      type: "text",
      required: true,
      unique: true,
      admin: {
        description:
          "The project's name in its address: lowercase letters, numbers and dashes. Made from the title until you edit it.",
      },
    },
    { name: "category", type: "text" },
    { name: "year", type: "text" },
    { name: "description", type: "textarea", required: true },
    // A Media id, checked like a relationship (docs/UPLOAD_REFERENCES_PLAN.md).
    { name: "image", type: "upload" },
    {
      name: "tags",
      type: "array",
      fields: [{ name: "label", type: "text", required: true }],
    },
    { name: "repoUrl", type: "text", label: "Code link", format: "link-url" },
    { name: "demoUrl", type: "text", label: "Live link", format: "link-url" },
    // The terminal library's Project archive (docs/TERMINAL_BLOCKS_PLAN.md §3).
    {
      name: "caseStudyUrl",
      type: "text",
      label: "Case study link",
      format: "link-url",
    },
    { name: "featured", type: "boolean" },
  ],
});
