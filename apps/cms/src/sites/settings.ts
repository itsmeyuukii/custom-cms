// A site's settings (docs/BLOCK_LIBRARIES_PLAN.md §2): values for the
// `settings` fields its config declares, stored on its Site row and
// validated like a collection's data.

import type { Prisma } from "@prisma/client";
import { fieldsToZod } from "@/fields/validation";
import { UserError } from "@/lib/form-errors";
import { prisma } from "@/lib/prisma";
import type { SiteConfig } from "./define";
import { getSiteConfig, siteRegistry } from "./registry";

export type SettingsValidationResult =
  { ok: true; data: Record<string, unknown> } | { ok: false; message: string };

/** Checks `data` against the site's settings fields, every problem by path. */
export function validateSiteSettings(
  site: SiteConfig,
  data: unknown,
): SettingsValidationResult {
  if (!site.settings) {
    return { ok: false, message: `Site "${site.slug}" has no settings` };
  }
  const result = fieldsToZod(site.settings).safeParse(data);
  if (result.success) return { ok: true, data: result.data };
  const message = result.error.issues
    .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
    .join("; ");
  return { ok: false, message };
}

/** The stored settings, or null (none saved, or no row yet). Never writes. */
export async function readSiteSettings(
  slug: string,
): Promise<Record<string, unknown> | null> {
  const row = await prisma.site.findUnique({
    where: { slug },
    select: { settings: true },
  });
  const settings = row?.settings;
  return settings && typeof settings === "object" && !Array.isArray(settings)
    ? (settings as Record<string, unknown>)
    : null;
}

/**
 * Validates and stores the site's settings, creating its row on the first
 * write. Callers check the permission (sites:settings) first.
 */
export async function saveSiteSettings(
  slug: string,
  input: unknown,
  { sites = siteRegistry }: { sites?: Record<string, SiteConfig> } = {},
) {
  const site = getSiteConfig(slug, sites);
  if (!site) throw new Error(`Unknown site: "${slug}"`);
  const result = validateSiteSettings(site, input);
  if (!result.ok) throw new UserError(`Invalid settings: ${result.message}`);

  const settings = result.data as Prisma.InputJsonObject;
  await prisma.site.upsert({
    where: { slug },
    update: { settings },
    create: { slug, settings },
  });
}
