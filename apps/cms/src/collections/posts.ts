// Posts as a Collection (docs/COLLECTIONS_PLAN.md §2 example, §4 phase 6)
// — the first real collection, replacing the hand-written Post Prisma
// model. Reuses the already-seeded posts:* permission keys rather than a
// parallel collection:posts:* taxonomy, per the access-shape note in
// COLLECTIONS_PLAN.md §2.

import { seoFields } from "@/fields/seo";
import { defineCollection } from "./types";

export const posts = defineCollection({
  slug: "posts",
  // Shown as the blog (docs/BLOG_PLAN.md): its posts are /blog on the
  // site. The slug stays "posts", like the API path and permission keys.
  label: "Blog",
  labelPlural: "Blogs",
  slugField: "slug",
  titleField: "title",
  access: {
    read: "public",
    create: ["posts:create"],
    update: ["posts:edit"],
    delete: ["posts:delete"],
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
          "The post's name in its address: lowercase letters, numbers and dashes. Made from the title until you edit it.",
      },
    },
    { name: "excerpt", type: "textarea" },
    { name: "body", type: "richText", required: true },
    { name: "publishedAt", type: "date" },
    { name: "category", type: "relationship", to: "categories" },
    // A Media id, checked like a relationship (docs/UPLOAD_REFERENCES_PLAN.md).
    { name: "cover", type: "upload" },
    // Search results and link previews (docs/SEO_PLAN.md §1).
    ...seoFields,
  ],
});
