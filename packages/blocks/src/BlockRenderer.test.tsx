import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BlockRenderer } from "./BlockRenderer";

afterEach(() => {
  vi.restoreAllMocks();
});

// The registry is passed in (docs/BLOCK_LIBRARIES_PLAN.md §1), so each
// app renders with the libraries it uses.
const registry = {
  title: ({ text }: { text: string }) => <h2>{text}</h2>,
  note: ({ text }: { text: string }) => <p>{text}</p>,
};

describe("BlockRenderer", () => {
  it("renders each block with the registry's component, in order", () => {
    render(
      <BlockRenderer
        registry={registry}
        blocks={[
          { id: "a", component: { key: "title" }, data: { text: "Hello" } },
          { id: "b", component: { key: "note" }, data: { text: "World" } },
        ]}
      />,
    );
    expect(screen.getByRole("heading").textContent).toBe("Hello");
    expect(screen.getByText("World").tagName).toBe("P");
  });

  it("skips a key the registry doesn't have, and warns outside production", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { container } = render(
      <BlockRenderer
        registry={registry}
        blocks={[
          { id: "a", component: { key: "toString" }, data: {} },
          { id: "b", component: { key: "gone" }, data: {} },
        ]}
      />,
    );
    expect(container.innerHTML).toBe("");
    expect(warn).toHaveBeenCalledWith(
      'No block component registered for key "gone"',
    );
  });
});
