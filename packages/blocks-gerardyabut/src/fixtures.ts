// Resolved data for the component tests: what the page API hands a
// block once its references are resolved (docs/BLOCK_LIBRARIES_PLAN.md §5).

import type { ResolvedImage } from "@custom-cms/blocks";
import type { Project } from "./project";

export function image(name: string): ResolvedImage {
  return {
    id: `img-${name}`,
    url: `/${name}.png`,
    alt: `${name} alt`,
    filename: `${name}.png`,
    mimeType: "image/png",
    size: 1,
  };
}

export function project(title: string, extra: Partial<Project> = {}): Project {
  return {
    id: `p-${title}`,
    slug: title.toLowerCase(),
    title,
    description: `${title} description`,
    ...extra,
  };
}
