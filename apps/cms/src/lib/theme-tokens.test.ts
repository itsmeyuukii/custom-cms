// docs/ADMIN_UI_PLAN.md §1: admin code colours through theme tokens
// (text-fg, bg-surface, border-line, ...), never a fixed palette colour,
// so dark mode needs no `dark:` variants and can't be half-applied.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(__dirname, "..");
const DIRS = ["components/ui", "app/admin", "app/login", "fields"];
const PALETTE =
  /\b[\w:/[\]&>*.-]*-(?:zinc|white|black|red|green|yellow|blue|amber|emerald|sky|indigo|rose|lime|cyan|purple|pink|orange|teal|violet|fuchsia|slate|gray|neutral|stone)(?:-\d+)?(?:\/\d+)?\b/g;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

describe("admin colours", () => {
  it("use theme tokens, not palette colours", () => {
    const found = DIRS.flatMap((dir) => files(join(SRC, dir))).flatMap((path) =>
      [...readFileSync(path, "utf8").matchAll(PALETTE)].map(
        (m) => `${relative(SRC, path)}: ${m[0]}`,
      ),
    );
    expect(found).toEqual([]);
  });
});
