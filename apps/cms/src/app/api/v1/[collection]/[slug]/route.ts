import { prisma } from "@/lib/prisma";
import { apiError, apiSuccess } from "@/lib/api-response";
import { auth } from "@/lib/auth";
import { collectionRegistry } from "@/collections/registry";
import { hasReadAccess } from "@/collections/access";
import { populateDocuments } from "@/collections/find";
import { parsePopulate } from "@/collections/query";
import { getSiteConfig, LEGACY_API_SITE } from "@/sites/registry";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ collection: string; slug: string }> },
) {
  const { collection: collectionSlug, slug } = await params;

  // The unscoped API answers as one site (docs/MULTI_SITE_PLAN.md §5).
  const config = getSiteConfig(LEGACY_API_SITE)!.collections.includes(
    collectionSlug,
  )
    ? collectionRegistry[collectionSlug]
    : undefined;
  if (!config) {
    return apiError(
      "COLLECTION_NOT_FOUND",
      `Unknown collection: "${collectionSlug}"`,
      404,
    );
  }

  const session = await auth();
  if (!(await hasReadAccess(session?.user?.roleSlugs, config))) {
    return apiError(
      "FORBIDDEN",
      `You don't have access to read collection "${collectionSlug}"`,
      403,
    );
  }

  const parsed = parsePopulate(config, new URL(request.url).searchParams);
  if (!parsed.ok) return apiError(parsed.code, parsed.message, 400);

  const document = await prisma.document.findFirst({
    where: {
      site: { slug: LEGACY_API_SITE },
      collection: collectionSlug,
      slug,
      status: "PUBLISHED",
    },
  });

  if (!document) {
    return apiError("NOT_FOUND", `${config.label} not found`, 404);
  }

  const [json] = await populateDocuments(
    session?.user?.roleSlugs,
    config,
    [document],
    parsed.populate,
  );
  return apiSuccess(json);
}
