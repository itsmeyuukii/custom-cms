import { coreKeys } from "@custom-cms/blocks-core";
import {
  gerardyabutKeys,
  gerardyabutSettings,
} from "@custom-cms/blocks-gerardyabut";
import { terminalKeys } from "@custom-cms/blocks-terminal";
import { defineSite } from "./define";

// apps/gerardyabut. Was `my-portfolio` (site and app folder) until
// 2026-12-06; the 20261206015231_rename_site_gerardyabut migration
// renamed its stored row.

export const gerardyabut = defineSite({
  slug: "gerardyabut",
  name: "Gerard Yabut",
  collections: ["posts", "categories", "projects"],
  // Every library, mixed on one page (docs/BLOCK_LIBRARIES_PLAN.md §1,
  // docs/TERMINAL_BLOCKS_PLAN.md).
  blocks: [...coreKeys, ...gerardyabutKeys, ...terminalKeys],
  // The nav and footer (docs/BLOCK_LIBRARIES_PLAN.md §2), declared in the
  // library so the frontend shares their type. Public.
  settings: gerardyabutSettings,
  // Projects show on the home page (docs/SITE_PREVIEW_PLAN.md §4), posts
  // at /blog/<slug> (docs/BLOG_PLAN.md §2).
  preview: {
    projects: () => "/",
    posts: (data) => `/blog/${String(data.slug ?? "")}`,
  },
});
