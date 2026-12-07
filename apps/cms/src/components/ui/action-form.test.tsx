import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { FormState } from "@/lib/form-errors";
import { ActionForm } from "./action-form";

function renderForm(
  action: (state: FormState, formData: FormData) => Promise<FormState>,
  resetOnSuccess?: boolean,
) {
  render(
    <ActionForm action={action} resetOnSuccess={resetOnSuccess}>
      <label htmlFor="title">Title</label>
      <input id="title" name="title" defaultValue="" />
      <button type="submit">Save</button>
    </ActionForm>,
  );
}

async function submit(title: string) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Title"), title);
  await user.click(screen.getByRole("button", { name: "Save" }));
}

describe("ActionForm", () => {
  it("sends the form's fields to the action", async () => {
    const action = vi
      .fn<(state: FormState, formData: FormData) => Promise<FormState>>()
      .mockResolvedValue({ error: null });
    renderForm(action);

    await submit("Hello");

    await vi.waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    const formData = action.mock.calls[0][1];
    expect(formData.get("title")).toBe("Hello");
  });

  // docs/ADMIN_UI_PLAN.md §5: "Save draft" and "Publish changes" are two
  // buttons on one form; the action reads which one was clicked.
  it("sends the clicked button's name and value", async () => {
    const user = userEvent.setup();
    const action = vi
      .fn<(state: FormState, formData: FormData) => Promise<FormState>>()
      .mockResolvedValue({ error: null });
    render(
      <ActionForm action={action}>
        <button type="submit" name="_intent" value="draft">
          Save draft
        </button>
        <button type="submit" name="_intent" value="publish">
          Publish
        </button>
      </ActionForm>,
    );

    await user.click(screen.getByRole("button", { name: "Publish" }));
    await vi.waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    expect(action.mock.calls[0][1].get("_intent")).toBe("publish");
  });

  it("shows the returned error and keeps what was typed", async () => {
    renderForm(async () => ({ error: "That slug is already in use" }));

    await submit("Hello");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "That slug is already in use",
    );
    expect(screen.getByLabelText("Title")).toHaveValue("Hello");
  });

  it("clears a previous error once a submit succeeds", async () => {
    const action = vi
      .fn<(state: FormState, formData: FormData) => Promise<FormState>>()
      .mockResolvedValueOnce({ error: "Name is required" })
      .mockResolvedValueOnce({ error: null });
    renderForm(action);

    await submit("a");
    expect(await screen.findByRole("alert")).toBeInTheDocument();

    await submit("b");
    await vi.waitFor(() =>
      expect(screen.queryByRole("alert")).not.toBeInTheDocument(),
    );
  });

  it("resets the fields after a success only when asked to", async () => {
    renderForm(async () => ({ error: null }), true);

    await submit("Hello");

    await vi.waitFor(() =>
      expect(screen.getByLabelText("Title")).toHaveValue(""),
    );
  });

  it("keeps the fields after a success by default (edit forms)", async () => {
    const action = vi.fn(async () => ({ error: null }));
    renderForm(action);

    await submit("Hello");

    await vi.waitFor(() => expect(action).toHaveBeenCalled());
    expect(screen.getByLabelText("Title")).toHaveValue("Hello");
  });

  // docs/MULTI_SITE_PLAN.md §4: the site settings form says it saved.
  it("shows the success message only after a successful submit", async () => {
    const action = vi
      .fn<(state: FormState, formData: FormData) => Promise<FormState>>()
      .mockResolvedValueOnce({ error: "Bad domain" })
      .mockResolvedValueOnce({ error: null });
    render(
      <ActionForm action={action} successMessage="Saved.">
        <label htmlFor="title">Title</label>
        <input id="title" name="title" defaultValue="" />
        <button type="submit">Save</button>
      </ActionForm>,
    );
    expect(screen.queryByRole("status")).not.toBeInTheDocument();

    await submit("a");
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();

    await submit("b");
    expect(await screen.findByRole("status")).toHaveTextContent("Saved.");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

// docs/ADMIN_UI_PLAN.md §6: an edit form saves on Ctrl/Cmd+S and asks
// before the page is left with unsaved changes.
describe("ActionForm edit guard", () => {
  function renderGuarded(
    action: (state: FormState, formData: FormData) => Promise<FormState>,
  ) {
    render(
      <ActionForm action={action} guardUnsaved>
        <label htmlFor="title">Title</label>
        <input id="title" name="title" defaultValue="" />
      </ActionForm>,
    );
  }

  function leave() {
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  }

  it("saves on Ctrl+S and Cmd+S", async () => {
    const user = userEvent.setup();
    const action = vi
      .fn<(state: FormState, formData: FormData) => Promise<FormState>>()
      .mockResolvedValue({ error: null });
    renderGuarded(action);

    await user.type(screen.getByLabelText("Title"), "A");
    await user.keyboard("{Control>}s{/Control}");
    await vi.waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    await user.keyboard("{Meta>}s{/Meta}");
    await vi.waitFor(() => expect(action).toHaveBeenCalledTimes(2));
  });

  it("asks before leaving with unsaved changes, until they're saved", async () => {
    const user = userEvent.setup();
    const action = vi
      .fn<(state: FormState, formData: FormData) => Promise<FormState>>()
      .mockResolvedValueOnce({ error: "Nope" })
      .mockResolvedValue({ error: null });
    renderGuarded(action);

    expect(leave()).toBe(false);
    await user.type(screen.getByLabelText("Title"), "A");
    expect(leave()).toBe(true);

    await user.keyboard("{Control>}s{/Control}");
    await screen.findByText("Nope");
    expect(leave()).toBe(true);

    await user.keyboard("{Control>}s{/Control}");
    await vi.waitFor(() => expect(leave()).toBe(false));
  });
});
