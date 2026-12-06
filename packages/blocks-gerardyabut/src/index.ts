// @custom-cms/blocks-gerardyabut: the portfolio's block configs, without
// React (docs/BLOCK_LIBRARIES_PLAN.md §3). Server code imports these; the
// components are at "@custom-cms/blocks-gerardyabut/components", the
// theme at "@custom-cms/blocks-gerardyabut/theme.css".

import { keysOf } from "@custom-cms/blocks";
import { about, contact, hero, projects, services } from "./configs";

export type { GerardyabutTargets, Project } from "./project";

export const gerardyabutConfigs = {
  "gerardyabut-hero": hero,
  "gerardyabut-projects": projects,
  "gerardyabut-services": services,
  "gerardyabut-about": about,
  "gerardyabut-contact": contact,
} as const;

export const gerardyabutKeys = keysOf(gerardyabutConfigs);

export { gerardyabutSettings, type SiteSettings } from "./settings";
