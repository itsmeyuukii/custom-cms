// The editor's mock search result (docs/SEO_PLAN.md §4): what a search
// engine would show for the form's current values, with the same
// fallbacks the site uses (§1, §3). Pure; SearchPreview.tsx feeds it the
// form as it's edited.

/** Where search results start cutting the title and description. */
export const TITLE_LENGTH = 60;
export const DESC_LENGTH = 160;

/** The site's side of the preview: its address and SEO defaults. */
export type PreviewSite = {
  domain: string | null;
  slug: string;
  name: string;
  titleTemplate?: string;
  defaultDesc?: string;
  /** The home page's title when it has no SEO title of its own. */
  homeTitle: string;
};

export type PreviewInput = {
  /** The form's current values, by field name. */
  values: Record<string, string>;
  /** Fields that can give the title, first filled in wins. */
  titleFields: string[];
  /** Fields that can give the description, then the site's default. */
  descFields: string[];
  slugField: string;
  /** The path before the slug: "/" for pages. */
  pathPrefix: string;
  site: PreviewSite;
};

function first(values: Record<string, string>, names: string[]) {
  for (const name of names) {
    const value = values[name]?.trim();
    if (value) return value;
  }
  return undefined;
}

export function searchPreview({
  values,
  titleFields,
  descFields,
  slugField,
  pathPrefix,
  site,
}: PreviewInput): { url: string; title: string; description: string | null } {
  const slug = values[slugField]?.trim() ?? "";
  const home = pathPrefix === "/" && slug === "home";
  const host = site.domain
    ? site.domain.replace(/^https?:\/\//, "")
    : site.slug;
  const path = home ? "" : `${pathPrefix}${slug}`;
  const own = values[titleFields[0]]?.trim();
  const title = home
    ? own || site.homeTitle
    : (site.titleTemplate ?? `%s | ${site.name}`).replace(
        "%s",
        first(values, titleFields) ?? "",
      );
  return {
    url: `${host}${path}`,
    title,
    description: first(values, descFields) ?? site.defaultDesc ?? null,
  };
}

/** `text` cut to `max` characters at a word, with an ellipsis. */
export function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > 0 ? cut.slice(0, space) : cut).trimEnd()}…`;
}
