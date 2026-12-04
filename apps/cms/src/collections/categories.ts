// Categories (docs/RELATIONSHIPS_PLAN.md §1): the first collection
// another one relates to (posts.category). Its own categories:*
// permissions, added by the categories_permissions migration.

import { defineCollection } from "./types";

export const categories = defineCollection({
  slug: "categories",
  label: "Category",
  labelPlural: "Categories",
  slugField: "slug",
  titleField: "name",
  access: {
    read: "public",
    create: ["categories:create"],
    update: ["categories:edit"],
    delete: ["categories:delete"],
  },
  fields: [
    { name: "name", type: "text", required: true },
    { name: "slug", type: "text", required: true, unique: true },
    { name: "description", type: "textarea" },
  ],
});
