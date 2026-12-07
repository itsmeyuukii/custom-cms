// docs/TERMINAL_BLOCKS_PLAN.md §1: the text sections, each headed
// "NN / Heading".

import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Bio } from "./Bio";
import { Principles } from "./Principles";
import { Stats } from "./Stats";
import { Timeline } from "./Timeline";

describe("Biography", () => {
  it("renders the numbered heading, paragraphs and signature", () => {
    render(
      <Bio
        index="01"
        heading="About"
        paragraphs={[{ text: "First." }, { text: "Second." }]}
        signature="— Ada"
      />,
    );
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
      "01 / About",
    );
    expect(screen.getByText("First.")).toBeInTheDocument();
    expect(screen.getByText("Second.")).toBeInTheDocument();
    expect(screen.getByText("— Ada")).toBeInTheDocument();
  });

  it("leaves the number out when there's none", () => {
    render(<Bio heading="About" />);
    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("About");
  });
});

describe("Principles", () => {
  it("numbers each principle", () => {
    render(
      <Principles
        heading="How I work"
        items={[
          { title: "Ship small", description: "Often." },
          { title: "Write it down" },
        ]}
      />,
    );
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(within(items[0]).getByText("01")).toBeInTheDocument();
    expect(
      within(items[1]).getByRole("heading", { level: 3 }),
    ).toHaveTextContent("Write it down");
    expect(screen.getByText("Often.")).toBeInTheDocument();
  });
});

describe("Stats grid", () => {
  it("renders each value with its label and note", () => {
    render(
      <Stats
        heading="Numbers"
        stats={[
          { value: "6+", label: "Years", note: "since 2019" },
          { value: "40", label: "Projects" },
        ]}
      />,
    );
    expect(screen.getByText("6+")).toBeInTheDocument();
    expect(screen.getByText("Years")).toBeInTheDocument();
    expect(screen.getByText("since 2019")).toBeInTheDocument();
    expect(screen.getAllByRole("term")).toHaveLength(2);
  });

  it("renders without a heading", () => {
    render(<Stats stats={[{ value: "1", label: "One" }]} />);
    expect(screen.queryByRole("heading")).toBeNull();
  });
});

describe("Experience timeline", () => {
  it("renders each entry with its period, role, company and tags", () => {
    render(
      <Timeline
        heading="Experience"
        entries={[
          {
            period: "2023 — now",
            role: "Lead engineer",
            company: "Acme",
            description: "Platform work.",
            tags: [{ label: "TypeScript" }, { label: "Postgres" }],
          },
          { period: "2020 — 2023", role: "Engineer" },
        ]}
      />,
    );
    const entries = screen
      .getAllByRole("listitem")
      .filter((item) => item.querySelector("h3"));
    expect(entries).toHaveLength(2);
    expect(within(entries[0]).getByText("2023 — now")).toBeInTheDocument();
    expect(
      within(entries[0]).getByRole("heading", { level: 3 }),
    ).toHaveTextContent("Lead engineer");
    expect(within(entries[0]).getByText("Acme")).toBeInTheDocument();
    expect(within(entries[0]).getByText("Postgres")).toBeInTheDocument();
    expect(within(entries[1]).queryByText("Acme")).toBeNull();
  });
});
