import { redirect } from "next/navigation";
import { ActionForm } from "@/components/ui/action-form";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Button } from "@/components/ui/button";
import { Description, Field, Label } from "@/components/ui/fieldset";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Text } from "@/components/ui/text";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { requireSite } from "@/sites/admin";
import { siteHref } from "@/sites/nav";
import { listRedirects } from "@/sites/redirects";
import { findSiteId } from "@/sites/site";
import { addRedirectAction, deleteRedirectAction } from "./actions";

// A site's redirects (docs/SEO_PLAN.md §5): made when a live page's slug
// changes, or added here by hand; sites:settings.
export default async function SiteRedirects({
  params,
}: {
  params: Promise<{ site: string }>;
}) {
  const site = requireSite((await params).site);
  const session = await auth();
  if (!(await hasPermission(session?.user?.roleSlugs, "sites:settings"))) {
    redirect(siteHref(site.slug, "pages"));
  }
  const siteId = await findSiteId(site.slug);
  const redirects = siteId ? await listRedirects(siteId) : [];

  return (
    <div className="max-w-3xl">
      <Breadcrumbs
        items={[
          { label: site.name, href: siteHref(site.slug, "pages") },
          { label: "Redirects" },
        ]}
      />
      <h1 className="text-2xl font-semibold text-fg">Redirects</h1>
      <Text>
        Old addresses and where they lead now. One is added when a published
        page&apos;s slug changes, so links and search rankings keep working.
      </Text>

      <ActionForm
        action={addRedirectAction.bind(null, site.slug)}
        successMessage="Redirect added."
        resetOnSuccess
        className="mt-6 grid items-end gap-4 sm:grid-cols-[1fr_1fr_auto]"
      >
        <Field>
          <Label htmlFor="from">From</Label>
          <Description className="text-xs">
            An old path, like /old-about
          </Description>
          <Input id="from" name="from" required placeholder="/old-about" />
        </Field>
        <Field>
          <Label htmlFor="to">To</Label>
          <Description className="text-xs">Where it lives now</Description>
          <Input id="to" name="to" required placeholder="/about" />
        </Field>
        <Button type="submit">Add redirect</Button>
      </ActionForm>

      {redirects.length === 0 ? (
        <Text className="mt-8">No redirects yet.</Text>
      ) : (
        <Table className="mt-8">
          <TableHead>
            <TableRow>
              <TableHeader>From</TableHeader>
              <TableHeader>To</TableHeader>
              <TableHeader>
                <span className="sr-only">Actions</span>
              </TableHeader>
            </TableRow>
          </TableHead>
          <TableBody>
            {redirects.map((row) => (
              <TableRow key={row.id}>
                <TableCell className="font-mono text-sm">{row.from}</TableCell>
                <TableCell className="font-mono text-sm">{row.to}</TableCell>
                <TableCell className="text-right">
                  <ActionForm
                    action={deleteRedirectAction.bind(null, site.slug, row.id)}
                  >
                    <button
                      type="submit"
                      aria-label={`Delete redirect from ${row.from}`}
                      className="text-xs text-danger hover:underline"
                    >
                      Delete
                    </button>
                  </ActionForm>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
