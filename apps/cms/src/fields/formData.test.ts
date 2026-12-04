// The shared form parsing (docs/TYPED_CONFIG_PLAN.md phase 5): the same
// coercion collection forms use, run over a block's fields.

import { describe, expect, it } from "vitest";
import { cardGrid } from "@/components/blocks/card-grid.config";
import { hero } from "@/components/blocks/hero.config";
import { UserError } from "@/lib/form-errors";
import { parseFormData } from "./formData";

function form(entries: [string, string][]) {
  const formData = new FormData();
  for (const [name, value] of entries) formData.append(name, value);
  return formData;
}

describe("parseFormData", () => {
  it("reads a block's text fields, dropping empty ones", () => {
    expect(
      parseFormData(
        hero.fields,
        form([
          ["_component", "hero"],
          ["heading", "  Hello  "],
          ["subheading", ""],
          ["ctaLabel", "Go"],
          ["ctaHref", "/go"],
        ]),
      ),
    ).toEqual({ heading: "Hello", ctaLabel: "Go", ctaHref: "/go" });
  });

  it("ignores form entries the fields don't declare", () => {
    expect(
      parseFormData(
        hero.fields,
        form([
          ["heading", "Hi"],
          ["onClick", "x"],
        ]),
      ),
    ).toEqual({ heading: "Hi" });
  });

  it("parses an array field from JSON", () => {
    expect(
      parseFormData(cardGrid.fields, form([["cards", '[{ "title": "One" }]']])),
    ).toEqual({ cards: [{ title: "One" }] });
  });

  it("says which field isn't valid JSON", () => {
    const run = () => parseFormData(cardGrid.fields, form([["cards", "["]]));

    expect(run).toThrow(UserError);
    expect(run).toThrow('"Cards" must be valid JSON');
  });
});
