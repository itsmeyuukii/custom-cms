import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PreviewBar } from "./PreviewBar";

describe("PreviewBar", () => {
  it("says a draft is shown and posts to the exit route", () => {
    render(<PreviewBar />);
    expect(screen.getByRole("status")).toHaveTextContent("Previewing a draft");
    const button = screen.getByRole("button", { name: "Exit preview" });
    const form = button.closest("form");
    expect(form).toHaveAttribute("action", "/api/draft/exit");
    expect(form).toHaveAttribute("method", "post");
  });
});
