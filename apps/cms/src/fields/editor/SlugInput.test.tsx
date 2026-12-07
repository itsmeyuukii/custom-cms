// docs/ADMIN_UI_PLAN.md §4: a new document's slug follows its title until
// it is edited by hand; a saved document's slug is locked behind Unlock,
// since changing it breaks links to it.

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { SlugInput } from "./SlugInput";

function Form({ defaultValue }: { defaultValue?: string }) {
  return (
    <form>
      <label htmlFor="title">Title</label>
      <input id="title" name="title" />
      <label htmlFor="slug">Slug</label>
      <SlugInput
        id="slug"
        name="slug"
        follow="title"
        defaultValue={defaultValue}
      />
    </form>
  );
}

describe("SlugInput", () => {
  it("follows the title until edited", async () => {
    const user = userEvent.setup();
    render(<Form />);
    const title = screen.getByRole("textbox", { name: "Title" });
    const slug = screen.getByRole("textbox", { name: "Slug" });

    await user.type(title, "Hello World!");
    expect(slug).toHaveValue("hello-world");

    await user.clear(slug);
    await user.type(slug, "custom");
    await user.type(title, " again");
    expect(slug).toHaveValue("custom");
  });

  it("locks a saved slug behind Unlock", async () => {
    const user = userEvent.setup();
    render(<Form defaultValue="saved" />);
    const slug = screen.getByRole("textbox", { name: "Slug" });

    expect(slug).toHaveAttribute("readonly");
    await user.type(screen.getByRole("textbox", { name: "Title" }), "New");
    expect(slug).toHaveValue("saved");

    await user.click(screen.getByRole("button", { name: "Unlock slug" }));
    expect(slug).not.toHaveAttribute("readonly");
    expect(slug).toHaveFocus();
  });
});
