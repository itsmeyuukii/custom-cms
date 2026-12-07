// A page's edit form, read (docs/ADMIN_UI_PLAN.md §6). The page's own
// fields are plain inputs; its blocks arrive as one JSON value from the
// blocks control (src/fields/editor/), each with its row id once saved.
// This checks the shape only: savePageContent validates each block.

import { UserError } from "@/lib/form-errors";

export type PageBlockInput = {
  /** The Block row's id; absent for a block added in this edit. */
  id?: string;
  component: string;
  data: Record<string, unknown>;
  hidden: boolean;
};

export type PageInput = {
  title: string;
  slug: string;
  seoTitle: string | null;
  seoDesc: string | null;
  /** A Media id (docs/SEO_PLAN.md §1), checked on save. */
  seoImage: string | null;
  noindex: boolean;
  canonical: string | null;
  blocks: PageBlockInput[];
};

function text(formData: FormData, name: string): string {
  return String(formData.get(name) ?? "").trim();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseBlocks(raw: string): PageBlockInput[] {
  if (raw === "") return [];
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new UserError("The blocks couldn't be read. Reload and try again.");
  }
  if (!Array.isArray(value)) {
    throw new UserError("The blocks couldn't be read. Reload and try again.");
  }
  return value.map((item, i) => {
    if (
      !isRecord(item) ||
      typeof item.component !== "string" ||
      !isRecord(item.data ?? {})
    ) {
      throw new UserError(`Block ${i + 1} couldn't be read.`);
    }
    return {
      id: typeof item.id === "string" ? item.id : undefined,
      component: item.component,
      data: isRecord(item.data) ? item.data : {},
      hidden: item.hidden === true,
    };
  });
}

export function parsePageForm(formData: FormData): PageInput {
  const title = text(formData, "title");
  const slug = text(formData, "slug");
  if (!title || !slug) throw new UserError("Title and slug are required");
  return {
    title,
    slug,
    seoTitle: text(formData, "seoTitle") || null,
    seoDesc: text(formData, "seoDesc") || null,
    seoImage: text(formData, "seoImage") || null,
    noindex: formData.get("noindex") === "on",
    canonical: text(formData, "canonical") || null,
    blocks: parseBlocks(text(formData, "blocks")),
  };
}
