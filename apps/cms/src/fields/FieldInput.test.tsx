// docs/RELATIONSHIPS_PLAN.md §4: a relationship is picked from a select
// of the target collection's documents, not typed in as an id. Many
// relationships and uploads are client controls: editor/editor.test.tsx.

import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FieldInput } from "./FieldInput";
import type { RelationshipOption } from "./types";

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
        options={{ relationships: { categories: options }, media: [] }}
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
        options={{ relationships: { categories: options }, media: [] }}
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
        options={{ relationships: { categories: options }, media: [] }}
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
        options={{ relationships: { categories: options }, media: [] }}
      />,
    );

    const select = screen.getByRole("combobox", { name: "Category" });
    expect(select).toHaveValue("gone");
    expect(
      screen.getByRole("option", { name: 'Missing ("gone")' }),
    ).toBeInTheDocument();
  });
});
