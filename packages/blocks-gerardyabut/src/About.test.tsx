import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { About } from "./About";
import { image } from "./fixtures";

describe("Portfolio About", () => {
  it("renders the text and the portrait", () => {
    render(
      <About
        heading="Software built with intent."
        body="I'm a software engineer."
        image={image("me")}
      />,
    );
    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe(
      "Software built with intent.",
    );
    expect(screen.getByText("I'm a software engineer.")).toBeInTheDocument();
    expect(screen.getByRole("img").getAttribute("src")).toBe("/me.png");
  });

  it("renders without an image (none picked, or deleted)", () => {
    render(<About heading="About" image={null} />);
    expect(screen.queryByRole("img")).toBeNull();
  });
});
