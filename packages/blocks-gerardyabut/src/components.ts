// The gerardyabut library: its configs with their components
// (docs/BLOCK_LIBRARIES_PLAN.md §3). Components receive resolved data:
// the Projects block gets project documents, typed by GerardyabutTargets.

import { defineLibrary } from "@custom-cms/blocks";
import { About } from "./About";
import { Contact } from "./Contact";
import { Hero } from "./Hero";
import { gerardyabutConfigs } from "./index";
import type { GerardyabutTargets } from "./project";
import { Projects } from "./Projects";
import { Services } from "./Services";

export const gerardyabutBlocks = defineLibrary<
  typeof gerardyabutConfigs,
  GerardyabutTargets
>({
  name: "Gerard Yabut",
  configs: gerardyabutConfigs,
  components: {
    "gerardyabut-hero": Hero,
    "gerardyabut-projects": Projects,
    "gerardyabut-services": Services,
    "gerardyabut-about": About,
    "gerardyabut-contact": Contact,
  },
});
