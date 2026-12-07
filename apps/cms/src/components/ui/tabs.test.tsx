// docs/ADMIN_UI_PLAN.md §6: an edit view's fields are split into tabs.
// Every panel stays in the form (so every field submits), and a field
// the browser finds invalid brings its tab forward.

import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Tabs } from "./tabs";

function renderTabs() {
  return render(
    <form>
      <Tabs
        label="Sections"
        tabs={[
          {
            label: "Content",
            content: <input aria-label="Title" name="title" />,
          },
          {
            label: "SEO",
            content: <input aria-label="SEO title" name="seoTitle" required />,
          },
        ]}
      />
    </form>,
  );
}

describe("Tabs", () => {
  it("shows the first tab, and switches", async () => {
    const user = userEvent.setup();
    renderTabs();

    expect(screen.getByRole("tab", { name: "Content" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByRole("tabpanel", { name: "Content" })).toBeVisible();
    expect(screen.getByLabelText("SEO title")).not.toBeVisible();

    await user.click(screen.getByRole("tab", { name: "SEO" }));
    expect(screen.getByLabelText("SEO title")).toBeVisible();
    expect(screen.getByLabelText("Title")).not.toBeVisible();
  });

  it("keeps every panel's fields in the form", () => {
    const { container } = renderTabs();
    const form = container.querySelector("form")!;
    expect([...new FormData(form).keys()]).toEqual(["title", "seoTitle"]);
  });

  it("brings an invalid field's tab forward", () => {
    renderTabs();
    fireEvent.invalid(screen.getByLabelText("SEO title"));
    expect(screen.getByRole("tab", { name: "SEO" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });
});
