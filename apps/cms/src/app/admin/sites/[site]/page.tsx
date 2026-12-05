import { redirect } from "next/navigation";
import { requireSite } from "@/sites/admin";
import { siteHref } from "@/sites/nav";

export default async function SiteHome({
  params,
}: {
  params: Promise<{ site: string }>;
}) {
  const { site } = await params;
  redirect(siteHref(requireSite(site).slug, "pages"));
}
