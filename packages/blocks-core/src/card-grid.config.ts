import { defineBlock } from "@custom-cms/blocks";

export const cardGrid = defineBlock({
  key: "card-grid",
  name: "Card Grid",
  description:
    "A responsive grid of cards, each with an image, title, and description.",
  fields: [
    {
      name: "cards",
      type: "array",
      fields: [
        { name: "title", type: "text", required: true },
        { name: "description", type: "text" },
        // SECURITY_REVIEW #8: this site or Vercel Blob only.
        { name: "imageUrl", type: "text", format: "image-url" },
      ],
    },
  ],
});
