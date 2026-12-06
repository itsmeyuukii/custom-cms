import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldGroup, Label } from "@/components/ui/fieldset";
import { Text } from "@/components/ui/text";
import { uploadMedia, deleteMedia } from "./actions";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";

export default async function AdminMediaLibrary() {
  const [media, session] = await Promise.all([
    prisma.media.findMany({ orderBy: { createdAt: "desc" } }),
    auth(),
  ]);

  const [canUpload, canDelete] = await Promise.all([
    hasPermission(session?.user?.roleSlugs, "media:upload"),
    hasPermission(session?.user?.roleSlugs, "media:delete"),
  ]);

  return (
    <div>
      <Breadcrumbs items={[{ label: "Library" }, { label: "Media" }]} />
      <h1 className="text-2xl font-semibold text-fg">Media</h1>

      {canUpload && (
        <ActionForm
          resetOnSuccess
          action={uploadMedia}
          className="mt-6 max-w-md space-y-3 rounded-lg border border-line p-4"
        >
          <FieldGroup>
            <Field>
              <Label htmlFor="file">File</Label>
              <input
                id="file"
                type="file"
                name="file"
                required
                accept="image/png,image/jpeg,image/gif,image/webp"
                className="mt-1 block w-full text-sm text-fg-soft file:mr-3 file:rounded-lg file:border-0 file:bg-elevation-2 file:px-3 file:py-2 file:text-sm file:font-medium file:text-fg hover:file:bg-elevation-3"
              />
            </Field>
            <Field>
              <Label htmlFor="alt">Alt text (optional)</Label>
              <Input id="alt" name="alt" />
            </Field>
          </FieldGroup>
          <Button type="submit">Upload</Button>
        </ActionForm>
      )}

      <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {media.map((item) => (
          <li key={item.id} className="rounded-lg border border-line p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.url}
              alt={item.alt ?? item.filename}
              className="h-24 w-full rounded-md object-cover"
            />
            <div className="mt-2 truncate text-xs text-fg">{item.filename}</div>
            <Input readOnly defaultValue={item.url} className="mt-1 text-xs" />
            {canDelete && (
              // An ActionForm, so "Can't delete: used by ..." shows here
              // (docs/UPLOAD_REFERENCES_PLAN.md §3).
              <ActionForm
                action={deleteMedia.bind(null, item.id)}
                className="mt-1 text-xs"
              >
                <button
                  type="submit"
                  className="text-xs text-danger hover:underline"
                >
                  Delete
                </button>
              </ActionForm>
            )}
          </li>
        ))}
        {media.length === 0 && (
          <li>
            <Text>No media yet.</Text>
          </li>
        )}
      </ul>
    </div>
  );
}
