// docs/TERMINAL_BLOCKS_PLAN.md §1: the blocks that show work and how to
// get in touch.

import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Contact } from "./Contact";
import { OpenSource } from "./OpenSource";
import type { TerminalProject } from "./project";
import { ProjectArchive } from "./ProjectArchive";

function project(
  title: string,
  extra: Partial<TerminalProject> = {},
): TerminalProject {
  return {
    id: `p-${title}`,
    slug: title.toLowerCase(),
    title,
    description: `${title} description`,
    ...extra,
  };
}

describe("Project archive", () => {
  it("numbers the projects in order, with year, tags and links", () => {
    render(
      <ProjectArchive
        index="03"
        heading="Archive"
        projects={[
          project("Alpha", {
            year: "2025",
            tags: [{ label: "Next.js" }],
            caseStudyUrl: "/work/alpha",
            demoUrl: "https://alpha.example.dev",
            repoUrl: "https://github.com/x/alpha",
          }),
          project("Beta"),
        ]}
      />,
    );
    const cards = screen.getAllByRole("article");
    expect(cards).toHaveLength(2);
    const alpha = within(cards[0]);
    expect(alpha.getByText("01")).toBeInTheDocument();
    expect(alpha.getByText("2025")).toBeInTheDocument();
    expect(alpha.getByRole("heading", { level: 3 })).toHaveTextContent("Alpha");
    expect(alpha.getByText("Next.js")).toBeInTheDocument();
    expect(
      alpha
        .getAllByRole("link")
        .map((link) => [link.textContent, link.getAttribute("href")]),
    ).toEqual([
      ["Case study", "/work/alpha"],
      ["Live", "https://alpha.example.dev"],
      ["GitHub", "https://github.com/x/alpha"],
    ]);
    expect(within(cards[1]).getByText("02")).toBeInTheDocument();
    expect(within(cards[1]).queryAllByRole("link")).toHaveLength(0);
  });

  it("leaves out unsafe links", () => {
    render(
      <ProjectArchive
        heading="Archive"
        projects={[project("Alpha", { demoUrl: "javascript:alert(1)" })]}
      />,
    );
    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });
});

describe("Open source", () => {
  it("renders the stats and each repo, linked when it has a safe link", () => {
    render(
      <OpenSource
        heading="Open source"
        stats={[{ value: "1.2k", label: "Stars" }]}
        repos={[
          {
            name: "tiny-cms",
            description: "A CMS.",
            language: "TypeScript",
            stars: "340",
            href: "https://github.com/x/tiny-cms",
          },
          { name: "dotfiles", href: "javascript:alert(1)" },
        ]}
      />,
    );
    expect(screen.getByText("1.2k")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /tiny-cms/ })).toHaveAttribute(
      "href",
      "https://github.com/x/tiny-cms",
    );
    expect(screen.getByText("TypeScript")).toBeInTheDocument();
    expect(screen.getByText("dotfiles")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /dotfiles/ })).toBeNull();
  });
});

describe("Contact", () => {
  it("renders each row, linked when it has a safe link", () => {
    render(
      <Contact
        index="05"
        heading="Contact"
        intro="Say hello."
        rows={[
          {
            label: "email",
            value: "ada@example.dev",
            href: "mailto:ada@example.dev",
          },
          { label: "location", value: "Manila" },
          { label: "bad", value: "nope", href: "javascript:alert(1)" },
        ]}
      />,
    );
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
      "05 / Contact",
    );
    expect(screen.getByText("Say hello.")).toBeInTheDocument();
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.getByRole("link")).toHaveAttribute(
      "href",
      "mailto:ada@example.dev",
    );
    expect(screen.getByText("Manila")).toBeInTheDocument();
    expect(screen.getByText("nope")).toBeInTheDocument();
  });
});
