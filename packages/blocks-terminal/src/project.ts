// A project as the Project archive block receives it: a document of the
// CMS's `projects` collection (apps/cms/src/collections/projects.ts),
// resolved by the page API (docs/TERMINAL_BLOCKS_PLAN.md §3).

import type { ResolvedDocument } from "@custom-cms/blocks";

export type TerminalProject = ResolvedDocument & {
  title: string;
  description: string;
  year?: string;
  tags?: { label: string }[];
  caseStudyUrl?: string;
  demoUrl?: string;
  repoUrl?: string;
};

/** The collections this library's blocks relate to, by slug. */
export type TerminalTargets = { projects: TerminalProject };
