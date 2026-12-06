// Field config → data type (docs/TYPED_CONFIG_PLAN.md §1). Configs are
// declared with `const` inference, so TypeScript keeps their literal field
// names, `required` flags and select values, and these types map that to
// the shape of the stored data. No generate step.
//
// `R` is the block registry a `blocks` field's items are typed against
// (docs/BLOCK_LIBRARIES_PLAN.md §1). This package knows no registry, so
// by default an item is any block; the CMS passes its own
// (apps/cms/src/fields/infer.ts).

import type { BlockConfig } from "./define";
import type {
  ArrayField,
  BlocksField,
  Field,
  RelationshipField,
  SelectField,
} from "./fields";

export type BlockRegistry = Readonly<Record<string, BlockConfig>>;

type Many<F, T> = F extends { many: true } ? T[] : T;

/** Flattens an intersection, so hovers and type tests see one object. */
type Simplify<T> = { [K in keyof T]: T[K] };

/** The blocks a blocks field allows: its `allow` list, or every block. */
type AllowedKeys<
  F extends BlocksField,
  R extends BlockRegistry,
> = F["allow"] extends readonly string[]
  ? Extract<F["allow"][number], keyof R & string>
  : keyof R & string;

/** One item per allowed block: its key, and data typed as its props. */
type BlockItem<K extends keyof R & string, R extends BlockRegistry> = {
  [P in K]: { component: P; data: DataOf<R[P]["fields"], R> };
}[K];

/** A blocks field's item when no registry is given. */
type AnyBlockItem = { component: string; data: Record<string, unknown> };

type ValueOf<F extends Field, R extends BlockRegistry | undefined> = F extends {
  type: "text" | "textarea" | "richText" | "date" | "upload";
}
  ? string
  : F extends { type: "number" }
    ? number
    : F extends { type: "boolean" }
      ? boolean
      : F extends SelectField
        ? Many<F, F["options"][number]["value"]>
        : F extends RelationshipField
          ? Many<F, string>
          : F extends ArrayField
            ? DataOf<F["fields"], R>[]
            : F extends BlocksField
              ? R extends BlockRegistry
                ? BlockItem<AllowedKeys<F, R>, R>[]
                : AnyBlockItem[]
              : never;

/** `required: true` fields are required keys, the rest are optional. */
export type DataOf<
  Fs extends readonly Field[],
  R extends BlockRegistry | undefined = undefined,
> = Simplify<
  {
    [
      F in Fs[number] as F extends { required: true } ? F["name"] : never
    ]: ValueOf<F, R>;
  } & {
    [
      F in Fs[number] as F extends { required: true } ? never : F["name"]
    ]?: ValueOf<F, R>;
  }
>;
