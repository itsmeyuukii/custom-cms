// @custom-cms/blocks-terminal: the terminal library's block configs,
// without React (docs/TERMINAL_BLOCKS_PLAN.md). Server code imports
// these; the components are at "@custom-cms/blocks-terminal/components",
// the theme at "@custom-cms/blocks-terminal/theme.css".

import { keysOf } from "@custom-cms/blocks";
import {
  bio,
  boot,
  contact,
  nav,
  openSource,
  projectArchive,
  principles,
  profile,
  stats,
  timeline,
} from "./configs";

export const terminalConfigs = {
  "terminal-boot": boot,
  "terminal-nav": nav,
  "terminal-profile": profile,
  "terminal-bio": bio,
  "terminal-principles": principles,
  "terminal-stats": stats,
  "terminal-timeline": timeline,
  "terminal-projects": projectArchive,
  "terminal-opensource": openSource,
  "terminal-contact": contact,
} as const;

export const terminalKeys = keysOf(terminalConfigs);

export type { TerminalProject, TerminalTargets } from "./project";
