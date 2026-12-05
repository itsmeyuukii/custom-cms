import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/rbac";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import {
  Description,
  Field,
  FieldGroup,
  Label,
} from "@/components/ui/fieldset";
import { Input } from "@/components/ui/input";
import { requireSite } from "@/sites/admin";
import { siteHref } from "@/sites/nav";
import { updateSiteDomain } from "./actions";

// docs/MULTI_SITE_PLAN.md §4: a site's per-environment setting, its
// domain, used for "View live" links.
export default async function SiteSettings({
  params,
}: {
  params: Promise<{ site: string }>;
}) {
  const site = requireSite((await params).site);
  const session = await auth();
  if (!(await hasPermission(session?.user?.roleSlugs, "sites:manage"))) {
    redirect(siteHref(site.slug, "pages"));
  }

  const row = await prisma.site.findUnique({
    where: { slug: site.slug },
    select: { domain: true },
  });

  return (
    <div className="max-w-md">
      <h1 className="text-2xl font-semibold text-zinc-900">
        {site.name} settings
      </h1>
      <ActionForm
        action={updateSiteDomain.bind(null, site.slug)}
        successMessage="Saved."
        className="mt-6"
      >
        <FieldGroup>
          <Field>
            <Label htmlFor="domain">Domain</Label>
            <Description>
              Where this site&apos;s frontend is deployed, e.g.
              https://example.dev. Used for &quot;View live&quot; links. Leave
              empty to clear.
            </Description>
            <Input
              id="domain"
              name="domain"
              defaultValue={row?.domain ?? ""}
              placeholder="https://example.dev"
            />
          </Field>
        </FieldGroup>
        <Button type="submit" className="mt-6">
          Save
        </Button>
      </ActionForm>
    </div>
  );
}
