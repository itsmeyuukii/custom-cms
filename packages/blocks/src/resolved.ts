// The props a block's component receives (docs/BLOCK_LIBRARIES_PLAN.md
// §5): a page's blocks come with their references resolved, so an
// upload is the image (or null, if it's gone) and a relationship is the
// related document (or null, or dropped from a list). A library names the
// shape of the collections it reads in `T`; anything else is a
// ResolvedDocument.

import type {
  ArrayField,
  Field,
  RelationshipField,
  SelectField,
} from "./fields";

/** An image, as the public API resolves an upload field. */
export type ResolvedImage = {
  id: string;
  url: string;
  alt: string | null;
  filename: string;
  mimeType: string;
  size: number;
};

/** A related document, as the public API resolves it. */
export type ResolvedDocument = {
  id: string;
  slug: string | null;
  [field: string]: unknown;
};

/** Collection slug → the document shape a library expects for it. */
export type ResolvedTargets = Readonly<Record<string, ResolvedDocument>>;

type Simplify<T> = { [K in keyof T]: T[K] };

type Target<F extends RelationshipField, T> = F["to"] extends keyof T
  ? T[F["to"]]
  : ResolvedDocument;

type ResolvedValue<F extends Field, T> = F extends { type: "upload" }
  ? ResolvedImage | null
  : F extends RelationshipField
    ? F extends { many: true }
      ? Target<F, T>[]
      : Target<F, T> | null
    : F extends { type: "text" | "textarea" | "richText" | "date" }
      ? string
      : F extends { type: "number" }
        ? number
        : F extends { type: "boolean" }
          ? boolean
          : F extends SelectField
            ? F extends { many: true }
              ? F["options"][number]["value"][]
              : F["options"][number]["value"]
            : F extends ArrayField
              ? ResolvedOf<F["fields"], T>[]
              : unknown; // blocks fields: not used inside library blocks

/** Like DataOf, with references resolved. */
export type ResolvedOf<Fs extends readonly Field[], T = object> = Simplify<
  {
    [
      F in Fs[number] as F extends { required: true } ? F["name"] : never
    ]: ResolvedValue<F, T>;
  } & {
    [
      F in Fs[number] as F extends { required: true } ? never : F["name"]
    ]?: ResolvedValue<F, T>;
  }
>;

/** A block component's props: its data, references resolved. */
export type ResolvedProps<
  B extends { fields: readonly Field[] },
  T = object,
> = ResolvedOf<B["fields"], T>;
