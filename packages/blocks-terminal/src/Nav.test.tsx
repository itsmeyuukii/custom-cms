import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Nav } from "./Nav";

describe("Section index", () => {
  it("numbers its links in order", () => {
    render(
      <Nav
        items={[
          { label: "About", href: "#about" },
          { label: "Work", href: "#work" },
        ]}
      />,
    );
    const nav = screen.getByRole("navigation", { name: "Sections" });
    const links = screen.getAllByRole("link");
    expect(nav).toContainElement(links[0]);
    expect(links.map((link) => link.textContent)).toEqual([
      "01About",
      "02Work",
    ]);
    expect(links[1]).toHaveAttribute("href", "#work");
  });

  it("leaves out a link that isn't safe", () => {
    render(
      <Nav
        items={[
          { label: "Bad", href: "javascript:alert(1)" },
          { label: "Contact", href: "#contact" },
        ]}
      />,
    );
    expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual(
      ["01Contact"],
    );
  });
});
