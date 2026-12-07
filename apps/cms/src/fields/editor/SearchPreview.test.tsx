// docs/SEO_PLAN.md §4: the SEO tab shows a mock search result that
// follows the form as it's edited, and the title and description fields
// count their characters against what search results show.

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { LengthCounter } from "./LengthCounter";
import { SearchPreview } from "./SearchPreview";

function Form() {
  return (
    <form>
      <label htmlFor="title">Title</label>
      <input id="title" name="title" defaultValue="About" />
      <label htmlFor="slug">Slug</label>
      <input id="slug" name="slug" defaultValue="about" />
      <label htmlFor="seoTitle">SEO title</label>
      <input id="seoTitle" name="seoTitle" />
      <LengthCounter target="seoTitle" max={10} />
      <SearchPreview
        titleFields={["seoTitle", "title"]}
        descFields={["seoDesc"]}
        slugField="slug"
        pathPrefix="/"
        site={{
          domain: "https://gerard.dev",
          slug: "gerardyabut",
          name: "Gerard",
          homeTitle: "Gerard",
        }}
      />
    </form>
  );
}

describe("SearchPreview", () => {
  it("shows the form's current title, address and description", async () => {
    const user = userEvent.setup();
    render(<Form />);
    const preview = screen.getByRole("figure", { name: "Search preview" });
    expect(preview).toHaveTextContent("gerard.dev/about");
    expect(preview).toHaveTextContent("About | Gerard");
    expect(preview).toHaveTextContent("No description");

    await user.type(screen.getByLabelText("SEO title"), "About me");
    expect(
      await screen.findByText("About me | Gerard", { exact: true }),
    ).toBeVisible();

    await user.clear(screen.getByLabelText("Slug"));
    await user.type(screen.getByLabelText("Slug"), "me");
    expect(await screen.findByText("gerard.dev/me")).toBeVisible();
  });
});

describe("LengthCounter", () => {
  it("counts the field's characters, warning past the limit", async () => {
    const user = userEvent.setup();
    render(<Form />);
    expect(screen.getByText("0 / 10")).toBeVisible();

    await user.type(screen.getByLabelText("SEO title"), "Twelve chars");
    const counter = await screen.findByText(/^12 \/ 10/);
    expect(counter).toHaveTextContent(
      "12 / 10, longer than search results show",
    );
  });
});
