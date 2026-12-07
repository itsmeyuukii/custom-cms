import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Boot } from "./Boot";

describe("Boot intro", () => {
  it("renders each line after the prompt, in a terminal scheme", () => {
    const { container } = render(
      <Boot
        anchor="top"
        prompt="~/portfolio $"
        lines={[{ text: "booting gerard.os" }, { text: "ready." }]}
      />,
    );
    const section = container.querySelector("section");
    expect(section).toHaveClass("terminal");
    expect(section).toHaveAttribute("data-scheme", "dark");
    expect(section).toHaveAttribute("id", "top");
    // One per line, and one before the blinking cursor.
    expect(screen.getAllByText("~/portfolio $")).toHaveLength(3);
    expect(screen.getByText("booting gerard.os")).toBeInTheDocument();
    expect(screen.getByText("ready.")).toBeInTheDocument();
  });

  it("staggers the lines and uses the paper scheme when asked", () => {
    const { container } = render(
      <Boot scheme="paper" lines={[{ text: "one" }, { text: "two" }]} />,
    );
    expect(container.querySelector("section")).toHaveAttribute(
      "data-scheme",
      "paper",
    );
    const lines = container.querySelectorAll<HTMLElement>(".t-boot-line");
    expect([...lines].map((line) => line.style.animationDelay)).toEqual([
      "0ms",
      "450ms",
    ]);
  });
});
