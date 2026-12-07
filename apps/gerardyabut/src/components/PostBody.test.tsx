// docs/BLOG_PLAN.md §1: a post's body is Markdown. Raw HTML is never
// rendered and unsafe links are dropped, whatever an editor typed.

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PostBody } from "./PostBody";

describe("PostBody", () => {
  it("renders headings, emphasis, lists, links and code", () => {
    render(
      <PostBody
        markdown={[
          "## A heading",
          "",
          "Some **bold** text and a [link](https://example.dev).",
          "",
          "- one",
          "- two",
          "",
          "```",
          "const x = 1;",
          "```",
        ].join("\n")}
      />,
    );
    expect(
      screen.getByRole("heading", { level: 2, name: "A heading" }),
    ).toBeVisible();
    expect(screen.getByText("bold").tagName).toBe("STRONG");
    expect(screen.getByRole("link", { name: "link" })).toHaveAttribute(
      "href",
      "https://example.dev",
    );
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByText("const x = 1;").closest("pre")).not.toBeNull();
  });

  it("keeps raw HTML as text and drops javascript: links", () => {
    const { container } = render(
      <PostBody
        markdown={
          '<script>alert(1)</script>\n\n<img src=x onerror="alert(1)">\n\n[bad](javascript:alert(1))'
        }
      />,
    );
    expect(container.querySelector("script, img")).toBeNull();
    const bad = screen.queryByRole("link", { name: "bad" });
    expect(bad?.getAttribute("href") ?? "").not.toContain("javascript");
  });

  it("opens links to other sites in a new tab", () => {
    render(<PostBody markdown="[out](https://example.dev) and [in](/about)" />);
    expect(screen.getByRole("link", { name: "out" })).toHaveAttribute(
      "target",
      "_blank",
    );
    expect(screen.getByRole("link", { name: "in" })).not.toHaveAttribute(
      "target",
    );
  });
});
