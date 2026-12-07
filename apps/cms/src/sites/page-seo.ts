// A page's share image in API responses (docs/SEO_PLAN.md §1): the
// column holds a Media id, and the public and draft page APIs answer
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
