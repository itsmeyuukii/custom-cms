import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldGroup, Label } from "@/components/ui/fieldset";
import { requireSite } from "@/sites/admin";
import { siteHref } from "@/sites/nav";
import { createPage } from "../actions";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";

export default async function NewPage({
  params,
}: {
  params: Promise<{ site: string }>;
}) {
  const site = requireSite((await params).site);
  const session = await auth();
  if (!(await hasPermission(session?.user?.roleSlugs, "pages:create")))
    redirect(siteHref(site.slug, "pages"));

  return (
    <div className="max-w-md">
      <Breadcrumbs
        items={[
          { label: site.name, href: siteHref(site.slug, "pages") },
          { label: "Pages", href: siteHref(site.slug, "pages") },
          { label: "New Page" },
        ]}
      />
      <h1 className="text-2xl font-semibold text-fg">New Page</h1>
      <ActionForm action={createPage.bind(null, site.slug)} className="mt-6">
        <FieldGroup>
          <Field>
            <Label htmlFor="title">Title</Label>
            <Input id="title" name="title" required />
          </Field>
          <Field>
            <Label htmlFor="slug">Slug</Label>
            <Input
              id="slug"
              name="slug"
              required
              pattern="[a-z0-9\-]+"
              placeholder="about-us"
            />
          </Field>
        </FieldGroup>
        <Button type="submit" className="mt-6">
          Create
        </Button>
      </ActionForm>
    </div>
  );
}
