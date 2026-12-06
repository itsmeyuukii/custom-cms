// Field config shape (docs/COLLECTIONS_PLAN.md §2). The field types live
// in @custom-cms/blocks so block libraries can use them
// (docs/BLOCK_LIBRARIES_PLAN.md §1); the admin-only shapes stay here.

import type { ContentStatus } from "@prisma/client";

export type {
  ArrayField,
  BaseField,
  BlocksField,
  BooleanField,
  DateField,
  Field,
  FieldType,
  NumberField,
  RelationshipField,
  SelectField,
  TextField,
  UploadField,
} from "@custom-cms/blocks";

/** One choice in a relationship picker (docs/RELATIONSHIPS_PLAN.md §4). */
export interface RelationshipOption {
  id: string;
  title: string;
  status: ContentStatus;
}

/** One image in an upload picker (docs/UPLOAD_REFERENCES_PLAN.md §4). */
export interface MediaOption {
  id: string;
  url: string;
  filename: string;
  alt: string | null;
}
