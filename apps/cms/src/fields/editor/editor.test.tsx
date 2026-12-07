// docs/ADMIN_UI_PLAN.md §4: array, blocks, many-relationship and upload
// fields are edited with controls, not JSON, and still submit what
// parseFormData (../formData.ts) reads.

import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { FieldInput } from "../FieldInput";
import type { Field } from "../types";
import type { BlockChoices, EditorOptions } from "./types";

const options: EditorOptions = {
  relationships: {
    categories: [
      { id: "c1", title: "News", status: "PUBLISHED" },
      { id: "c2", title: "Ideas", status: "DRAFT" },
      { id: "c3", title: "Old", status: "ARCHIVED" },
    ],
  },
  media: [
    { id: "m1", url: "/one.png", filename: "one.png", alt: "One" },
    { id: "m2", url: "/two.png", filename: "two.png", alt: null },
  ],
};

const blocks: BlockChoices = {
  hero: {
    name: "Hero",
    description: "A big heading",
    fields: [
      { name: "heading", type: "text" },
      { name: "image", type: "upload" },
    ],
  },
  quote: {
    name: "Quote",
    fields: [{ name: "text", type: "textarea" }],
  },
  stats: {
    name: "Stats",
    fields: [{ name: "value", type: "number" }],
  },
};

/** The value a named hidden input submits, parsed when it's JSON. */
function submitted(container: HTMLElement, name: string): unknown {
  const input = container.querySelector<HTMLInputElement>(
    `input[type="hidden"][name="${name}"]`,
  );
  if (!input) throw new Error(`no hidden input "${name}"`);
  return input.value === "" ? undefined : JSON.parse(input.value);
}

function submittedAll(container: HTMLElement, name: string): string[] {
  return [
    ...container.querySelectorAll<HTMLInputElement>(
      `input[type="hidden"][name="${name}"]`,
    ),
  ].map((input) => input.value);
}

const links = {
  name: "links",
  type: "array",
  fields: [
    { name: "label", type: "text" },
    { name: "href", type: "text" },
  ],
} as const satisfies Field;

describe("array field", () => {
  it("shows each row titled by its first text field", () => {
    render(
      <FieldInput
        field={links}
        defaultValue={[{ label: "Home", href: "/" }, {}]}
      />,
    );

    const group = screen.getByRole("group", { name: "Links" });
    expect(
      within(group)
        .getAllByRole("heading", { level: 3 })
        .map((h) => h.textContent),
    ).toEqual(["Home", "Row 2"]);
    expect(
      within(group).getAllByRole("textbox", { name: "Label" })[0],
    ).toHaveValue("Home");
  });

  it("adds, edits, moves, duplicates and removes rows", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <FieldInput field={links} defaultValue={[{ label: "A", href: "/a" }]} />,
    );

    await user.click(screen.getByRole("button", { name: "Add Links" }));
    const labels = screen.getAllByRole("textbox", { name: "Label" });
    await user.type(labels[1], "B");
    expect(submitted(container, "links")).toEqual([
      { label: "A", href: "/a" },
      { label: "B" },
    ]);

    await user.click(screen.getByRole("button", { name: "Move B up" }));
    expect(submitted(container, "links")).toEqual([
      { label: "B" },
      { label: "A", href: "/a" },
    ]);

    await user.click(screen.getByRole("button", { name: "Duplicate A" }));
    expect(submitted(container, "links")).toEqual([
      { label: "B" },
      { label: "A", href: "/a" },
      { label: "A", href: "/a" },
    ]);

    await user.click(screen.getByRole("button", { name: "Remove B" }));
    expect(submitted(container, "links")).toEqual([
      { label: "A", href: "/a" },
      { label: "A", href: "/a" },
    ]);
  });

  it("collapses a row", async () => {
    const user = userEvent.setup();
    render(<FieldInput field={links} defaultValue={[{ label: "A" }]} />);

    const toggle = screen.getByRole("button", { name: "Collapse A" });
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    await user.click(toggle);
    expect(screen.queryByRole("textbox", { name: "Label" })).toBeNull();
    expect(screen.getByRole("button", { name: "Expand A" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("submits nothing when there are no rows", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <FieldInput field={links} defaultValue={[{ label: "A" }]} />,
    );
    await user.click(screen.getByRole("button", { name: "Remove A" }));
    expect(submitted(container, "links")).toBeUndefined();
  });
});

describe("blocks field", () => {
  const body = {
    name: "body",
    type: "blocks",
    allow: ["hero", "quote"],
  } as const satisfies Field;

  it("offers only the allowed blocks, by name and description", async () => {
    const user = userEvent.setup();
    render(<FieldInput field={body} blocks={blocks} options={options} />);

    await user.click(screen.getByRole("button", { name: "Add block" }));
    const menu = screen.getByRole("menu", { name: "Blocks" });
    const items = within(menu).getAllByRole("menuitem");
    expect(items.map((item) => item.textContent)).toEqual([
      "HeroA big heading",
      "Quote",
    ]);
  });

  it("adds a block and edits its fields as a form", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <FieldInput field={body} blocks={blocks} options={options} />,
    );

    await user.click(screen.getByRole("button", { name: "Add block" }));
    await user.click(screen.getByRole("menuitem", { name: /Hero/ }));
    await user.type(screen.getByRole("textbox", { name: "Heading" }), "Hi");
    expect(submitted(container, "body")).toEqual([
      { component: "hero", data: { heading: "Hi" } },
    ]);
    expect(
      screen.getByRole("heading", { level: 3, name: "Hero: Hi" }),
    ).toBeInTheDocument();
  });

  it("keeps a block it doesn't know as it is, so saving reports it", () => {
    const { container } = render(
      <FieldInput
        field={body}
        blocks={blocks}
        defaultValue={[{ component: "gone", data: { x: 1 } }]}
      />,
    );
    expect(screen.getByText('Unknown block "gone"')).toBeInTheDocument();
    expect(submitted(container, "body")).toEqual([
      { component: "gone", data: { x: 1 } },
    ]);
  });
});

describe("relationship field (many)", () => {
  const tags = {
    name: "tags",
    type: "relationship",
    to: "categories",
    many: true,
  } as const satisfies Field;

  it("shows the picks as chips, in order, missing ones too", () => {
    const { container } = render(
      <FieldInput
        field={tags}
        defaultValue={["c3", "gone", "c1"]}
        options={options}
      />,
    );

    const list = screen.getByRole("list", { name: "Tags" });
    expect(
      within(list)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual([
      expect.stringContaining("Old (Archived)"),
      expect.stringContaining('Missing ("gone")'),
      expect.stringContaining("News"),
    ]);
    expect(submittedAll(container, "tags")).toEqual(["c3", "gone", "c1"]);
  });

  it("adds from the remaining choices and removes a chip", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <FieldInput field={tags} defaultValue={["c1"]} options={options} />,
    );

    const add = screen.getByRole("combobox", { name: "Add to Tags" });
    expect(
      within(add)
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual(["Add…", "Ideas (Draft)", "Old (Archived)"]);
    await user.selectOptions(add, "c2");
    expect(submittedAll(container, "tags")).toEqual(["c1", "c2"]);

    await user.click(screen.getByRole("button", { name: "Remove News" }));
    expect(submittedAll(container, "tags")).toEqual(["c2"]);
  });
});

describe("upload field", () => {
  const cover = { name: "cover", type: "upload" } as const satisfies Field;

  it("shows the chosen image, and removes it", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <FieldInput field={cover} defaultValue="m2" options={options} />,
    );

    const group = screen.getByRole("group", { name: "Cover" });
    expect(within(group).getByText("two.png")).toBeInTheDocument();
    expect(submittedAll(container, "cover")).toEqual(["m2"]);

    await user.click(within(group).getByRole("button", { name: "Remove" }));
    expect(within(group).getByText("No image")).toBeInTheDocument();
    expect(submittedAll(container, "cover")).toEqual([""]);
  });

  it("chooses an image from a searchable dialog", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <FieldInput field={cover} options={options} />,
    );

    await user.click(screen.getByRole("button", { name: "Choose" }));
    const dialog = screen.getByRole("dialog", { name: "Choose an image" });
    await user.type(
      within(dialog).getByRole("searchbox", { name: "Search images" }),
      "two",
    );
    expect(
      within(dialog)
        .getAllByRole("button", { name: /\.png$/ })
        .map((b) => b.getAttribute("aria-label")),
    ).toEqual(["two.png"]);
    await user.click(within(dialog).getByRole("button", { name: "two.png" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(submittedAll(container, "cover")).toEqual(["m2"]);
  });

  it("uploads a new image and picks it", async () => {
    const user = userEvent.setup();
    const upload = vi.fn(async () => ({
      media: { id: "m9", url: "/new.png", filename: "new.png", alt: null },
    }));
    const { container } = render(
      <FieldInput field={cover} options={options} upload={upload} />,
    );

    await user.click(screen.getByRole("button", { name: "Choose" }));
    await user.upload(
      screen.getByLabelText("Upload new"),
      new File(["x"], "new.png", { type: "image/png" }),
    );

    expect(upload).toHaveBeenCalledOnce();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("new.png")).toBeInTheDocument();
    expect(submittedAll(container, "cover")).toEqual(["m9"]);
  });

  it("shows an upload's error and stays open", async () => {
    const user = userEvent.setup();
    const upload = vi.fn(async () => ({ error: "File is too large" }));
    render(<FieldInput field={cover} options={options} upload={upload} />);

    await user.click(screen.getByRole("button", { name: "Choose" }));
    await user.upload(
      screen.getByLabelText("Upload new"),
      new File(["x"], "big.png", { type: "image/png" }),
    );

    expect(
      within(screen.getByRole("dialog")).getByText("File is too large"),
    ).toBeInTheDocument();
  });

  it("has no upload without permission", async () => {
    const user = userEvent.setup();
    render(<FieldInput field={cover} options={options} />);
    await user.click(screen.getByRole("button", { name: "Choose" }));
    expect(screen.queryByLabelText("Upload new")).toBeNull();
  });

  it("keeps a stored id with no image, so saving reports it", () => {
    const { container } = render(
      <FieldInput field={cover} defaultValue="gone" options={options} />,
    );
    expect(screen.getByText('Missing ("gone")')).toBeInTheDocument();
    expect(submittedAll(container, "cover")).toEqual(["gone"]);
  });

  it("offers nothing to change when read-only", () => {
    render(
      <FieldInput field={cover} defaultValue="m1" options={options} disabled />,
    );
    expect(screen.queryByRole("button", { name: "Choose" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Remove" })).toBeNull();
  });
});

describe("admin hints", () => {
  it("shows a description under the input, and a placeholder", () => {
    render(
      <FieldInput
        field={{
          name: "anchor",
          type: "text",
          admin: { description: "Letters and dashes", placeholder: "about" },
        }}
      />,
    );
    const input = screen.getByRole("textbox", { name: "Anchor" });
    expect(input).toHaveAttribute("placeholder", "about");
    expect(input).toHaveAccessibleDescription("Letters and dashes");
  });

  it("describes nested fields too", async () => {
    render(
      <FieldInput
        field={{
          name: "items",
          type: "array",
          fields: [
            { name: "anchor", type: "text", admin: { description: "Dashes" } },
          ],
        }}
        defaultValue={[{}]}
      />,
    );
    expect(
      screen.getByRole("textbox", { name: "Anchor" }),
    ).toHaveAccessibleDescription("Dashes");
  });
});

// "Add block" forms reset after a successful submit (ActionForm's
// resetOnSuccess calls form.reset()), which React state doesn't hear.
describe("form reset", () => {
  it("puts the stored value back", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <form>
        <FieldInput field={links} defaultValue={[{ label: "A" }]} />
      </form>,
    );
    await user.click(screen.getByRole("button", { name: "Remove A" }));
    expect(submitted(container, "links")).toBeUndefined();

    act(() => container.querySelector("form")!.reset());
    expect(submitted(container, "links")).toEqual([{ label: "A" }]);
  });
});

// docs/ADMIN_UI_PLAN.md §6: a page's blocks keep their row ids, and can
// be hidden from the site without being removed.
describe("page blocks", () => {
  const body = { name: "blocks", type: "blocks" } as const satisfies Field;

  it("keeps each block's id and hides a block", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <FieldInput
        field={body}
        blocks={blocks}
        pageBlocks
        defaultValue={[
          { id: "b1", component: "quote", data: { text: "Hi" } },
          { id: "b2", component: "quote", data: { text: "Yo" }, hidden: true },
        ]}
      />,
    );

    expect(screen.getByText("Hidden")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Hide Quote" }));
    expect(submitted(container, "blocks")).toEqual([
      { id: "b1", component: "quote", data: { text: "Hi" }, hidden: true },
      { id: "b2", component: "quote", data: { text: "Yo" }, hidden: true },
    ]);
    await user.click(screen.getAllByRole("button", { name: "Show Quote" })[1]);
    expect(submitted(container, "blocks")).toEqual([
      { id: "b1", component: "quote", data: { text: "Hi" }, hidden: true },
      { id: "b2", component: "quote", data: { text: "Yo" }, hidden: false },
    ]);
  });

  it("submits an empty list when every block is removed", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <FieldInput
        field={body}
        blocks={blocks}
        pageBlocks
        defaultValue={[{ id: "b1", component: "hero", data: {} }]}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Remove Hero" }));
    expect(submitted(container, "blocks")).toEqual([]);
  });
});
