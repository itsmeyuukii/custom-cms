// docs/BLOG_PLAN.md §2, §4: where gerardyabut shows a document, for the
// Preview button (and, later, redirects and the search preview).

import { describe, expect, it } from "vitest";
import { gerardyabut } from "./gerardyabut.site";

describe("gerardyabut's preview map", () => {
  it("shows a post at /blog/<slug> and projects on the home page", () => {
    expect(gerardyabut.preview.posts({ slug: "hello" })).toBe("/blog/hello");
    expect(gerardyabut.preview.projects()).toBe("/");
  });
});
