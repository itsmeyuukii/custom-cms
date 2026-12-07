// Draft Mode on (docs/SITE_PREVIEW_PLAN.md §3): the CMS's Preview button
// lands here with a signed link. Only a genuine, unexpired link for this
// site turns it on, and the redirect goes to the link's own path.
import { draftMode } from "next/headers";
import { redirect } from "next/navigation";
import { previewTarget } from "@/lib/preview";

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token");
  const path = await previewTarget(token);
  if (!path) {
    return new Response("Invalid or expired preview link", { status: 401 });
  }
  (await draftMode()).enable();
  redirect(path);
}
