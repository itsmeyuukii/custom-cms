// PostToolUse hook: run Prettier on the file Claude just edited or wrote,
// so `npm run format:check` doesn't fail at PR time (and no follow-up
// "fix formatting" commit is needed). Respects .prettierignore and skips
// files Prettier can't parse. Never blocks the edit: any failure here
// (no Prettier installed yet, a syntax error mid-edit) exits 0 silently.

import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

try {
  const input = JSON.parse(readFileSync(0, "utf8"));
  const file = input?.tool_input?.file_path;
  const root = process.env.CLAUDE_PROJECT_DIR || input?.cwd;
  if (!file || !root) process.exit(0);

  const abs = path.resolve(file);
  const rel = path.relative(root, abs);
  // Only format files inside this repo.
  if (rel.startsWith("..") || path.isAbsolute(rel)) process.exit(0);

  const require = createRequire(path.join(root, "package.json"));
  // require.resolve finds Prettier's CJS entry, whose API sits on `default`.
  const mod = await import(
    "file:///" + require.resolve("prettier").replace(/\\/g, "/")
  );
  const prettier = mod.default ?? mod;

  const info = await prettier.getFileInfo(abs, {
    ignorePath: path.join(root, ".prettierignore"),
  });
  if (info.ignored || !info.inferredParser) process.exit(0);

  const source = readFileSync(abs, "utf8");
  const options = (await prettier.resolveConfig(abs)) ?? {};
  const formatted = await prettier.format(source, {
    ...options,
    filepath: abs,
  });
  if (formatted !== source) writeFileSync(abs, formatted);
} catch {
  // Formatting is a convenience; format:check in create-pr is the gate.
}
process.exit(0);
