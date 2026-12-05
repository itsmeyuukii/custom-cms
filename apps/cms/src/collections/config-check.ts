// Config mistakes a type can't catch (docs/RELATIONSHIPS_PLAN.md §1):
// a relationship's `to` must name a registered collection, and a
// titleField must be one of the collection's text fields. Checked by a
// unit test over the real registry, so a typo fails CI.

import type { BlockConfig } from "@/components/blocks/define";
import type { CollectionConfig, Field } from "./types";

function relationshipProblems(
  owner: string,
  fields: readonly Field[],
  slugs: ReadonlySet<string>,
  prefix = "",
): string[] {
  return fields.flatMap((field) => {
    const path = `${prefix}${field.name}`;
    if (field.type === "relationship" && !slugs.has(field.to)) {
      return [`${owner}: ${path} relates to unknown collection "${field.to}"`];
    }
    if (field.type === "array") {
      return relationshipProblems(owner, field.fields, slugs, `${path}.`);
    }
    return [];
  });
}

/**
 * `pages` is a static folder beside `api/v1/sites/[site]/[collection]`
 * (docs/MULTI_SITE_PLAN.md §1), so a collection with that slug would
 * never be answered. `sites` stays reserved so a collection can't be
 * mistaken for the site prefix in a path.
 */
const RESERVED_SLUGS = ["pages", "sites"];

export function configProblems(
  collections: readonly CollectionConfig[],
  blocks: readonly BlockConfig[],
): string[] {
  const slugs = new Set(collections.map((c) => c.slug));
  const problems: string[] = [];

  for (const config of collections) {
    const owner = `Collection "${config.slug}"`;
    if (RESERVED_SLUGS.includes(config.slug)) {
      problems.push(
        `${owner}: "${config.slug}" is reserved by the API's routes`,
      );
    }
    problems.push(...relationshipProblems(owner, config.fields, slugs));
    if (config.titleField !== undefined) {
      const field = config.fields.find((f) => f.name === config.titleField);
      if (field?.type !== "text") {
        problems.push(
          `${owner}: titleField "${config.titleField}" is not a text field`,
        );
      }
    }
  }
  for (const block of blocks) {
    problems.push(
      ...relationshipProblems(`Block "${block.key}"`, block.fields, slugs),
    );
  }
  return problems;
}
