import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { collectionRegistry } from "@/collections/registry";
import { hasCollectionAccess } from "@/collections/access";
import { FieldInput } from "@/fields/FieldInput";
import { mediaOptions, relationshipOptions } from "@/collections/options";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/fieldset";
import { createDocumentAction } from "../actions";

export default async function NewDocument({
  params,
}: {
  params: Promise<{ collection: string }>;
}) {
  const { collection: slug } = await params;

  const config = collectionRegistry[slug];
  if (!config) notFound();

  const session = await auth();
  const canCreate = await hasCollectionAccess(
    session?.user?.roleSlugs,
    config,
    "create",
  );
  if (!canCreate) redirect(`/admin/${slug}`);

  const [options, media] = await Promise.all([
    relationshipOptions(config.fields),
    mediaOptions(config.fields),
  ]);
  const createThisDocument = createDocumentAction.bind(null, slug);

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-semibold text-zinc-900">
        New {config.label}
      </h1>
      <ActionForm action={createThisDocument} className="mt-6">
        <FieldGroup>
          {config.fields.map((field) => (
            <FieldInput
              key={field.name}
              field={field}
              options={options[field.name]}
              media={media}
            />
          ))}
        </FieldGroup>
        <Button type="submit" className="mt-6">
          Create
        </Button>
      </ActionForm>
    </div>
  );
}
