import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Hero } from "./Hero";

describe("Portfolio Hero", () => {
  it("renders the heading, eyebrow, buttons and stats", () => {
    render(
      <Hero
        eyebrow="Software Engineer"
        heading="I build software."
        primaryLabel="View my work"
        primaryHref="#work"
        secondaryLabel="Get in touch"
        secondaryHref="mailto:me@example.dev"
        stats={[{ value: "6+", label: "Years" }]}
      />,
    );
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "I build software.",
    );
    expect(screen.getByText("Software Engineer")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "View my work" }).getAttribute("href"),
    ).toBe("#work");
    expect(
      screen.getByRole("link", { name: "Get in touch" }).getAttribute("href"),
    ).toBe("mailto:me@example.dev");
    expect(screen.getByText("6+")).toBeInTheDocument();
  });

  it("leaves out a button without a label or with an unsafe link", () => {
    render(
      <Hero
        heading="Hi"
        primaryLabel="Bad"
        primaryHref="javascript:alert(1)"
        secondaryHref="#contact"
      />,
    );
    expect(screen.queryAllByRole("link")).toHaveLength(0);
    expect(screen.queryByRole("term")).toBeNull();
  });
});
