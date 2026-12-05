// Media rows for e2e tests without a Vercel Blob token
// (docs/UPLOAD_REFERENCES_PLAN.md §6). CI has no token, so uploading
// through the Media page only runs locally (media.spec.ts); tests that
// only need an image in the library insert the row directly. Its URL is
// an image this site already serves, so thumbnails load and the CSP
// allows it. Deleting it through the app works too: the Blob delete
// after the row's commit only logs its failure.

import { test } from "@playwright/test";
import { prisma } from "../src/lib/prisma";

export async function createMediaRow(filename: string) {
  const admin = await prisma.user.findUniqueOrThrow({
    where: { email: "admin@example.com" },
  });
  return prisma.media.create({
    data: {
      filename,
      url: "/next.svg",
      mimeType: "image/svg+xml",
      size: 1,
      uploaderId: admin.id,
    },
  });
}

/** Removes what a test made, whatever it got to. */
async function cleanUp({
  mediaIds = [],
  documentSlugs = [],
}: {
  mediaIds?: string[];
  documentSlugs?: string[];
}) {
  await prisma.document.deleteMany({ where: { slug: { in: documentSlugs } } });
  await prisma.media.deleteMany({ where: { id: { in: mediaIds } } });
}

/**
 * Call inside a describe: push what each test makes, and it's removed
 * after the test, in an afterEach hook. A hook still runs when the test
 * times out, which a try/finally inside the test doesn't get to finish.
 */
export function trackCleanUp() {
  const made = { mediaIds: [] as string[], documentSlugs: [] as string[] };
  test.afterEach(async () => {
    await cleanUp(made);
    made.mediaIds.length = 0;
    made.documentSlugs.length = 0;
  });
  return made;
}
