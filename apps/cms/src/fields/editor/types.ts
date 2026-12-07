// What the field editor (docs/ADMIN_UI_PLAN.md §4) needs besides a
// field's config and value. Plain data, so a Server Component page can
// pass it to the client controls.

import type { Field, MediaOption, RelationshipOption } from "../types";

/** One block a blocks field can add: its name, description and fields. */
export type BlockChoice = {
  readonly name: string;
  readonly description?: string;
  readonly fields: readonly Field[];
};

/** The blocks a blocks field can hold, by key. */
export type BlockChoices = Readonly<Record<string, BlockChoice>>;

/** A form's relationship and upload choices (src/collections/options.ts). */
export type EditorOptions = {
  /** Choices for relationship fields at any depth, by target collection. */
  relationships: Record<string, RelationshipOption[]>;
  /** Choices for upload fields at any depth. */
  media: MediaOption[];
};

export type UploadResult = { media: MediaOption } | { error: string };

/** Uploads the form's `file` (src/app/admin/media/actions.ts). */
export type UploadAction = (formData: FormData) => Promise<UploadResult>;

/** Everything a nested control needs, passed down unchanged. */
export type EditorContext = {
  options: EditorOptions;
  blocks: BlockChoices;
  /** Absent without media:upload: the picker then only chooses. */
  upload?: UploadAction;
  disabled: boolean;
  /** A page's own blocks: rows keep their ids and can be hidden. */
  pageBlocks?: boolean;
};
