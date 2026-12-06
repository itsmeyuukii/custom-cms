import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { image, project } from "./fixtures";
import { Projects } from "./Projects";

describe("Portfolio Projects", () => {
  it("shows the first featured project large, the rest as cards, in order", () => {
    render(
      <Projects
        heading="Software I've shipped."
        anchor="work"
        projects={[
          project("Alpha"),
          project("Beta", { featured: true, category: "App" }),
          project("Gamma"),
        ]}
      />,
    );
    const titles = screen
      .getAllByRole("heading", { level: 3 })
      .map((h) => h.textContent);
    expect(titles).toEqual(["Beta", "Alpha", "Gamma"]);
    expect(screen.getByText(/Featured — App/)).toBeInTheDocument();
    expect(document.getElementById("work")).not.toBeNull();
  });

  it("shows a project's image, tags and safe links only", () => {
    render(
      <Projects
        heading="Work"
        projects={[
          project("Alpha", {
            image: image("alpha"),
            tags: [{ label: "TypeScript" }],
            repoUrl: "https://github.com/x/alpha",
            demoUrl: "javascript:alert(1)",
          }),
        ]}
      />,
    );
    const card = screen.getByRole("article");
    expect(within(card).getByRole("img").getAttribute("alt")).toBe("alpha alt");
    expect(within(card).getByText("TypeScript")).toBeInTheDocument();
    expect(within(card).getAllByRole("link")).toHaveLength(1);
    expect(
      within(card).getByRole("link", { name: /Code/ }).getAttribute("href"),
    ).toBe("https://github.com/x/alpha");
  });

  it("skips an image from a host that isn't allowed, and renders with none picked", () => {
    const { rerender } = render(
      <Projects
        heading="Work"
        projects={[
          project("Alpha", {
            image: { ...image("x"), url: "https://evil.example/x.png" },
          }),
        ]}
      />,
    );
    expect(screen.queryByRole("img")).toBeNull();
    rerender(<Projects heading="Work" />);
    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("Work");
    expect(screen.queryByRole("article")).toBeNull();
  });
});
