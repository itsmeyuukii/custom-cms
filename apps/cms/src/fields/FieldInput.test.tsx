// docs/RELATIONSHIPS_PLAN.md §4: a relationship is picked from a select
// of the target collection's documents, not typed in as an id.

import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FieldInput } from "./FieldInput";
import type { MediaOption, RelationshipOption } from "./types";

const options: RelationshipOption[] = [
  { id: "c1", title: "News", status: "PUBLISHED" },
  { id: "c2", title: "Ideas", status: "DRAFT" },
  { id: "c3", title: "Old", status: "ARCHIVED" },
];

function optionLabels(select: HTMLElement) {
  return within(select)
    .getAllByRole("option")
    .map((option) => option.textContent);
}

describe("FieldInput relationship", () => {
  it("offers None and each target, marking unpublished ones", () => {
    render(
      <FieldInput
        field={{ name: "category", type: "relationship", to: "categories" }}
        options={options}
      />,
    );

    const select = screen.getByRole("combobox", { name: "Category" });
    expect(optionLabels(select)).toEqual([
      "None",
      "News",
      "Ideas (Draft)",
      "Old (Archived)",
    ]);
    expect(select).toHaveValue("");
  });

  it("selects the stored target", () => {
    render(
      <FieldInput
        field={{ name: "category", type: "relationship", to: "categories" }}
        defaultValue="c2"
        options={options}
      />,
    );

    expect(screen.getByRole("combobox", { name: "Category" })).toHaveValue(
      "c2",
    );
  });

  it("asks for a choice when the field is required", () => {
    render(
      <FieldInput
        field={{
          name: "category",
          type: "relationship",
          to: "categories",
          required: true,
        }}
        options={options}
      />,
    );

    const select = screen.getByRole("combobox", { name: "Category" });
    expect(select).toBeRequired();
    expect(screen.getByRole("option", { name: "Select…" })).toBeDisabled();
    expect(optionLabels(select)).not.toContain("None");
  });

  it("keeps a stored id with no target, so saving reports it", () => {
    render(
      <FieldInput
        field={{ name: "category", type: "relationship", to: "categories" }}
        defaultValue="gone"
        options={options}
      />,
    );

    const select = screen.getByRole("combobox", { name: "Category" });
    expect(select).toHaveValue("gone");
    expect(
      screen.getByRole("option", { name: 'Missing ("gone")' }),
    ).toBeInTheDocument();
  });

  it("picks several for a many relationship", () => {
    render(
      <FieldInput
        field={{
          name: "tags",
          type: "relationship",
          to: "categories",
          many: true,
        }}
        defaultValue={["c3", "gone", "c1"]}
        options={options}
      />,
    );

    const select = screen.getByRole("listbox", { name: "Tags" });
    expect(optionLabels(select)).toEqual([
      "News",
      "Ideas (Draft)",
      "Old (Archived)",
      'Missing ("gone")',
    ]);
    const selected = within(select)
      .getAllByRole("option")
      .filter((option) => (option as HTMLOptionElement).selected)
      .map((option) => (option as HTMLOptionElement).value);
    expect(selected).toEqual(["c1", "c3", "gone"]);
  });
});

// docs/UPLOAD_REFERENCES_PLAN.md §4: an upload is picked from a grid of
// thumbnails, each a radio named by its filename.
describe("FieldInput upload", () => {
  const media: MediaOption[] = [
    { id: "m1", url: "/one.png", filename: "one.png", alt: "One" },
    { id: "m2", url: "/two.png", filename: "two.png", alt: null },
  ];

  it("offers None and each image as radios in a labelled group", () => {
    render(
      <FieldInput field={{ name: "cover", type: "upload" }} media={media} />,
    );

    const group = screen.getByRole("group", { name: "Cover" });
    const radios = within(group).getAllByRole("radio");
    expect(radios.map((radio) => radio.getAttribute("value"))).toEqual([
      "",
      "m1",
      "m2",
    ]);
    expect(within(group).getByRole("radio", { name: "None" })).toBeChecked();
    expect(
      within(group).getByRole("radio", { name: "one.png" }),
    ).toHaveAttribute("name", "cover");
    // Thumbnails are decoration: the filename names the choice.
    expect(group.querySelector('img[src="/one.png"]')).toHaveAttribute(
      "alt",
      "",
    );
    expect(
      within(group).getByRole("link", { name: /Media page/ }),
    ).toHaveAttribute("href", "/admin/media");
  });

  it("checks the stored image", () => {
    render(
      <FieldInput
        field={{ name: "cover", type: "upload" }}
        defaultValue="m2"
        media={media}
      />,
    );

    expect(screen.getByRole("radio", { name: "two.png" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "None" })).not.toBeChecked();
  });

  it("has no None when required, and asks for a choice", () => {
    render(
      <FieldInput
        field={{ name: "cover", type: "upload", required: true }}
        media={media}
      />,
    );

    expect(screen.queryByRole("radio", { name: "None" })).toBeNull();
    expect(screen.getByRole("radio", { name: "one.png" })).toBeRequired();
  });

  it("keeps a stored id with no image, so saving reports it", () => {
    render(
      <FieldInput
        field={{ name: "cover", type: "upload" }}
        defaultValue="gone"
        media={media}
      />,
    );

    const missing = screen.getByRole("radio", { name: 'Missing ("gone")' });
    expect(missing).toBeChecked();
    expect(missing).toHaveAttribute("value", "gone");
  });

  it("disables every choice when the form is read-only", () => {
    render(
      <FieldInput
        field={{ name: "cover", type: "upload" }}
        media={media}
        disabled
      />,
    );

    for (const radio of screen.getAllByRole("radio")) {
      expect(radio).toBeDisabled();
    }
  });
});
