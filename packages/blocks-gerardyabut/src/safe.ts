import { isAllowedImageUrl, isSafeLinkUrl } from "@custom-cms/blocks";
import type { ResolvedImage } from "@custom-cms/blocks";

// Checked again when rendering (defence in depth, as the core blocks do):
// a link or image that doesn't pass is left out, never rendered as-is.

/** The href if it's a safe link, else undefined. */
export function safeHref(href: string | undefined): string | undefined {
  return href && isSafeLinkUrl(href) ? href : undefined;
}

/** The image if its URL is on an allowed host, else undefined. */
export function safeImage(
  image: ResolvedImage | null | undefined,
): ResolvedImage | undefined {
  return image && isAllowedImageUrl(image.url) ? image : undefined;
}
