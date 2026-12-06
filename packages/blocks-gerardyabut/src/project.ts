// A project as the Projects block receives it: a document of the CMS's
// `projects` collection (apps/cms/src/collections/projects.ts), resolved
// by the page API with its image (docs/BLOCK_LIBRARIES_PLAN.md §4-§5).

import type { ResolvedDocument, ResolvedImage } from "@custom-cms/blocks";

export type Project = ResolvedDocument & {
  title: string;
  description: string;
  category?: string;
  year?: string;
  image?: ResolvedImage | null;
  tags?: { label: string }[];
  repoUrl?: string;
  demoUrl?: string;
  featured?: boolean;
};

/** The collections this library's blocks relate to, by slug. */
export type GerardyabutTargets = { projects: Project };
