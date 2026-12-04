// Field config → data type (docs/TYPED_CONFIG_PLAN.md §1). Configs are
// declared with `const` inference (defineCollection), so TypeScript keeps
// their literal field names, `required` flags and select values, and
// these types map that to the shape of the stored data. No generate step.

import type {
  BlockConfigs,
  BlockKey,
  BlockProps,
} from "@/components/blocks/configs";
import type {
  ArrayField,
  BlocksField,
  Field,
  RelationshipField,
  SelectField,
} from "./types";

type Many<F, T> = F extends { many: true } ? T[] : T;

/** Flattens an intersection, so hovers and type tests see one object. */
type Simplify<T> = { [K in keyof T]: T[K] };

/** The blocks a blocks field allows: its `allow` list, or every block. */
type AllowedKeys<F extends BlocksField> = F["allow"] extends readonly string[]
  ? Extract<F["allow"][number], BlockKey>
  : BlockKey;

/** One item per allowed block: its key, and data typed as its props. */
type BlockItem<K extends BlockKey> = {
  [P in K]: { component: P; data: BlockProps<BlockConfigs[P]> };
}[K];

type ValueOf<F extends Field> = F extends {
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
            ? DataOf<F["fields"]>[]
            : F extends BlocksField
              ? BlockItem<AllowedKeys<F>>[]
              : never;

/** `required: true` fields are required keys, the rest are optional. */
export type DataOf<Fs extends readonly Field[]> = Simplify<
  {
    [
      F in Fs[number] as F extends { required: true } ? F["name"] : never
    ]: ValueOf<F>;
  } & {
    [
      F in Fs[number] as F extends { required: true } ? never : F["name"]
    ]?: ValueOf<F>;
  }
>;
