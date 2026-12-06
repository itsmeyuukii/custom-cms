import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Contact } from "./Contact";

describe("Portfolio Contact", () => {
  it("renders the call to action with its link", () => {
    render(
      <Contact
        eyebrow="Let's talk"
        heading="Have a project in mind?"
        body="I'm taking on new work."
        buttonLabel="hello@example.dev"
        buttonHref="mailto:hello@example.dev"
      />,
    );
    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe(
      "Have a project in mind?",
    );
    expect(
      screen
        .getByRole("link", { name: "hello@example.dev" })
        .getAttribute("href"),
    ).toBe("mailto:hello@example.dev");
  });

  it("leaves the button out when its link isn't safe", () => {
    render(
      <Contact
        heading="Hi"
        buttonLabel="Click"
        buttonHref="javascript:alert(1)"
      />,
    );
    expect(screen.queryByRole("link")).toBeNull();
  });
});
