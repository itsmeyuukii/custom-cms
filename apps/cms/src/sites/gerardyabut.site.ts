import { defineSite } from "./define";

// apps/gerardyabut. Was `my-portfolio` (site and app folder) until
// 2026-12-06; the 20261206015231_rename_site_gerardyabut migration
// renamed its stored row.
export const gerardyabut = defineSite({
  slug: "gerardyabut",
  name: "Gerard Yabut",
  collections: ["posts", "categories"],
});
