// Site config mistakes a type can't catch (docs/MULTI_SITE_PLAN.md §1),
// checked by a unit test over the real registry so a typo fails CI.

import type { SiteConfig } from "./define";

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export function siteProblems(
  sites: readonly SiteConfig[],
  collectionSlugs: readonly string[],
  blockKeys: readonly string[],
): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const site of sites) {
    const owner = `Site "${site.slug}"`;
    if (!SLUG.test(site.slug)) {
      problems.push(
        `${owner}: slug must be lowercase letters and digits, separated by single hyphens`,
      );
    }
    if (seen.has(site.slug)) {
      problems.push(`${owner}: slug used by more than one site`);
    }
    seen.add(site.slug);
    for (const slug of site.collections) {
      if (!collectionSlugs.includes(slug)) {
        problems.push(`${owner}: unknown collection "${slug}"`);
      }
    }
    for (const key of site.blocks ?? []) {
      if (!blockKeys.includes(key)) {
        problems.push(`${owner}: unknown block "${key}"`);
      }
    }
  }
  return problems;
}
