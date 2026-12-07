// The site's metadata (docs/SEO_PLAN.md §3): built from a page's SEO
// fields and the site's SEO defaults in the CMS, with the fallbacks of
// §1. Pure, so the layout and both page routes share one tested shape.

import type { ResolvedImage } from "@custom-cms/blocks";
import type { Metadata } from "next";
import { postPath } from "./blog";
import type { CmsSite } from "./cms";

/** The site, as far as metadata needs it. */
export type SeoSite = {
  domain: string | null;
  settings: {
    name: string;
    role?: string;
    seoTitleTemplate?: string;
    seoDefaultDesc?: string;
    seoDefaultImage?: ResolvedImage | null;
  };
};

/** A page (later a post), as far as metadata needs it. */
export type SeoContent = {
  title: string;
  seoTitle?: string | null;
  seoDesc?: string | null;
  seoImage?: ResolvedImage | null;
  noindex?: boolean;
  canonical?: string | null;
};

function defaultTitle({ name, role }: SeoSite["settings"]): string {
  return role ? `${name}, ${role}` : name;
}

function titleTemplate(settings: SeoSite["settings"]): string {
  return settings.seoTitleTemplate ?? `%s | ${settings.name}`;
}

function defaultDescription(settings: SeoSite["settings"]): string {
  return (
    settings.seoDefaultDesc ??
    (settings.role
      ? `${settings.name}, ${settings.role}.`
      : `${settings.name}'s portfolio.`)
  );
}

/** For the root layout: the title pattern, base URL and defaults. */
export function siteMetadata(site: SeoSite): Metadata {
  return {
    ...(site.domain && { metadataBase: new URL(site.domain) }),
    title: {
      default: defaultTitle(site.settings),
      template: titleTemplate(site.settings),
    },
    description: defaultDescription(site.settings),
  };
}

/**
 * For a page at `path`: its title, description, canonical address, share
 * cards and robots rule. The home page's title is its SEO title whole
 * (not through the pattern), else the site's default title.
 */
export function pageMetadata(
  content: SeoContent,
  site: SeoSite,
  path: string,
  { home = false, draft = false }: { home?: boolean; draft?: boolean } = {},
): Metadata {
  const { settings } = site;
  const own = content.seoTitle || undefined;
  const fullTitle = home
    ? (own ?? defaultTitle(settings))
    : titleTemplate(settings).replace("%s", own ?? content.title);
  const description =
    content.seoDesc || settings.seoDefaultDesc || defaultDescription(settings);
  const image = content.seoImage ?? settings.seoDefaultImage ?? null;
  // Relative addresses only mean something with the site's domain as base.
  const url = site.domain ? path : undefined;
  const canonical = content.canonical || url;

  return {
    ...(home
      ? own && { title: { absolute: own } }
      : { title: own ?? content.title }),
    description,
    ...(canonical && { alternates: { canonical } }),
    openGraph: {
      type: "website",
      siteName: settings.name,
      title: fullTitle,
      description,
      ...(url && { url }),
      ...(image && {
        images: [{ url: image.url, ...(image.alt && { alt: image.alt }) }],
      }),
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title: fullTitle,
      description,
      ...(image && { images: [image.url] }),
    },
    ...((content.noindex || draft) && { robots: { index: false } }),
  };
}

/** The CMS's site as metadata reads it: just its name until settings are saved. */
export function toSeoSite(site: CmsSite): SeoSite {
  return {
    domain: site.domain,
    settings: site.settings ?? { name: site.name },
  };
}

/** A post, as far as its metadata needs it (docs/BLOG_PLAN.md §3). */
export type SeoPost = SeoContent & {
  slug: string;
  excerpt?: string;
  cover?: ResolvedImage | null;
  publishedAt?: string;
};

/**
 * A post's metadata: a page's, at /blog/<slug>, with the excerpt and cover
 * standing in for a missing SEO description and share image, as an article.
 */
export function postMetadata(
  post: SeoPost,
  site: SeoSite,
  { draft = false }: { draft?: boolean } = {},
): Metadata {
  const metadata = pageMetadata(
    {
      ...post,
      seoDesc: post.seoDesc || post.excerpt,
      seoImage: post.seoImage ?? post.cover,
    },
    site,
    postPath(post.slug),
    { draft },
  );
  return {
    ...metadata,
    openGraph: {
      ...metadata.openGraph,
      type: "article",
      ...(post.publishedAt && { publishedTime: post.publishedAt }),
    },
  };
}
