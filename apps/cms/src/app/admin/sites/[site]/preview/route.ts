// The admin's Preview button (docs/SITE_PREVIEW_PLAN.md §4):
// ?page=<id>, or ?collection=<slug>&id=<id>. Checks the editor's access,
// then redirects to the site with a fresh signed link.
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { previewRedirect } from "@/sites/preview-route";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ site: string }> },
) {
  const { site } = await params;
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  const result = await previewRedirect(
    site,
    new URL(request.url).searchParams,
    session.user.roleSlugs,
  );
  if (result.status === 307) {
    return NextResponse.redirect(new URL(result.location, request.url));
  }
  return new Response(
    result.status === 403
      ? "You can't preview this."
      : "There's no preview for this.",
    { status: result.status },
  );
}
