import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldGroup, Label } from "@/components/ui/fieldset";
import { LEGACY_API_SITE } from "@/sites/registry";
import { createPage } from "../actions";

export default async function NewPage() {
  const session = await auth();
  if (!(await hasPermission(session?.user?.roleSlugs, "pages:create")))
    redirect("/admin/pages");

  return (
    <div className="max-w-md">
      <h1 className="text-2xl font-semibold text-zinc-900">New Page</h1>
      {/* One site until the admin moves under /admin/sites/[site]
          (docs/MULTI_SITE_PLAN.md §4, phase 2). */}
      <ActionForm
        action={createPage.bind(null, LEGACY_API_SITE)}
        className="mt-6"
      >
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
