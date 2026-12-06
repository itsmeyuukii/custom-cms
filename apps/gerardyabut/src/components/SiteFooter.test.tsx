// The footer, from the site's settings (docs/BLOCK_LIBRARIES_PLAN.md §2, §6).

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SiteFooter } from "./SiteFooter";

describe("SiteFooter", () => {
  it("renders the name and the social links, opening in a new tab", () => {
    render(
      <SiteFooter
        settings={{
          name: "Gerard Yabut",
          socials: [{ label: "GitHub", href: "https://github.com/example" }],
        }}
      />,
    );
    expect(
      screen.getByText(/Gerard Yabut\. All rights reserved\./),
    ).toBeTruthy();
    const link = screen.getByRole("link", { name: "GitHub" });
    expect(link).toHaveAttribute("href", "https://github.com/example");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noreferrer");
  });

  it("leaves out unsafe links", () => {
    render(
      <SiteFooter
        settings={{
          name: "G",
          socials: [{ label: "Bad", href: "javascript:alert(1)" }],
        }}
      />,
    );
    expect(screen.queryByRole("link", { name: "Bad" })).toBeNull();
  });
});
