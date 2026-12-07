// docs/ADMIN_UI_PLAN.md §3: a link or image URL field says what's allowed
// without every config repeating it; a config's own description wins.

import { describe, expect, it } from "vitest";
import { fieldDescription } from "./labels";

describe("fieldDescription", () => {
  it("is the config's description", () => {
    expect(
      fieldDescription({
        name: "a",
        type: "text",
        format: "link-url",
        admin: { description: "Own words" },
      }),
    ).toBe("Own words");
  });

  it("explains a link or image URL field's format", () => {
    expect(
      fieldDescription({ name: "a", type: "text", format: "link-url" }),
    ).toMatch(/^A page on this site \(\/about\), a #section/);
    expect(
      fieldDescription({ name: "a", type: "text", format: "image-url" }),
    ).toMatch(/^An image on this site/);
  });

  it("is nothing otherwise", () => {
    expect(fieldDescription({ name: "a", type: "text" })).toBeUndefined();
  });
});
