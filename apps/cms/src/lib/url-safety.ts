// URL rules (docs/URL_SAFETY_PLAN.md). They live in @custom-cms/blocks,
// since block components check URLs too (docs/BLOCK_LIBRARIES_PLAN.md §1).
export {
  BLOB_HOST_SUFFIX,
  URL_FORMATS,
  isAllowedImageUrl,
  isBlobUrl,
  isSafeLinkUrl,
  type UrlFormat,
} from "@custom-cms/blocks";
