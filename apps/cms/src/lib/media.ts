// Deleting an image (docs/UPLOAD_REFERENCES_PLAN.md §3). The database
// part lives here, apart from the server action, so it can be tested
// against a real database; the action deletes the file afterwards.

import { prisma } from "./prisma";
import { assertNotReferenced, type Configs } from "./references";

/**
 * Locks the image FOR UPDATE, refuses with a UserError naming what still
 * uses it, else deletes the row and returns its file's URL. A concurrent
 * write holding the image FOR SHARE (assertReferencesExist) finishes
 * first and is then found here, or waits and then finds no image.
 */
export async function deleteMediaRow(
  id: string,
  configs?: Configs,
): Promise<{ url: string }> {
  return prisma.$transaction(async (tx) => {
    await assertNotReferenced(tx, { kind: "media", id }, configs);
    const media = await tx.media.findUnique({ where: { id } });
    // Not a UserError: the Media page only offers images that exist, so
    // this is a double submit or a stale page, for the error screen.
    if (!media) throw new Error("Media not found");
    await tx.media.delete({ where: { id } });
    return { url: media.url };
  });
}
