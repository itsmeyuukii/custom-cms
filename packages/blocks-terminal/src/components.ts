// The terminal library: its configs with their components
// (docs/TERMINAL_BLOCKS_PLAN.md §1). Components receive resolved data:
// the Project archive gets project documents, typed by TerminalTargets.

import { defineLibrary } from "@custom-cms/blocks";
import { Bio } from "./Bio";
import { Boot } from "./Boot";
import { Contact } from "./Contact";
import { terminalConfigs } from "./index";
import { Nav } from "./Nav";
import { OpenSource } from "./OpenSource";
import { Principles } from "./Principles";
import { Profile } from "./Profile";
import type { TerminalTargets } from "./project";
import { ProjectArchive } from "./ProjectArchive";
import { Stats } from "./Stats";
import { Timeline } from "./Timeline";

export const terminalBlocks = defineLibrary<
  typeof terminalConfigs,
  TerminalTargets
>({
  name: "Terminal",
  configs: terminalConfigs,
  components: {
    "terminal-boot": Boot,
    "terminal-nav": Nav,
    "terminal-profile": Profile,
    "terminal-bio": Bio,
    "terminal-principles": Principles,
    "terminal-stats": Stats,
    "terminal-timeline": Timeline,
    "terminal-projects": ProjectArchive,
    "terminal-opensource": OpenSource,
    "terminal-contact": Contact,
  },
});
