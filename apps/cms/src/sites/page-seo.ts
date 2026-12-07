// Share images in API responses (docs/SEO_PLAN.md §1, §2). A page's
// column and a site's settings hold a Media id; the public and draft APIs answer
// with the image itself, as an upload field in block data resolves.

import { loadImages } from "@/collections/find";

/** The page with `seoImageId` swapped for `seoImage`, resolved or null. */
export async function withSeoImage<T extends { seoImageId: string | null }>(
  page: T,
) {
  const { seoImageId, ...rest } = page;
  const images = await loadImages(seoImageId ? [seoImageId] : []);
  return {
    ...rest,
    seoImage: (seoImageId && images.get(seoImageId)) || null,
  };
}

/**
 * Site settings with `seoDefaultImage` resolved (docs/SEO_PLAN.md §2),
 * or null when none are saved.
 */
export async function withDefaultImage(
  settings: Record<string, unknown> | null,
) {
  if (!settings || typeof settings.seoDefaultImage !== "string") {
    return settings;
  }
  const id = settings.seoDefaultImage;
  const images = await loadImages([id]);
  return { ...settings, seoDefaultImage: images.get(id) ?? null };
}
