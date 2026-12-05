"use server";

import { put, del } from "@vercel/blob";
import { revalidatePath } from "next/cache";
import { type FormState, toFormState, UserError } from "@/lib/form-errors";
import { requirePermission } from "@/lib/rbac";
import { deleteMediaRow } from "@/lib/media";
import { isBlobUrl } from "@/lib/url-safety";
import { prisma } from "@/lib/prisma";

const ALLOWED_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
];
const MAX_FILE_SIZE_BYTES = 4 * 1024 * 1024; // 4 MB, see docs/MEDIA_PLAN.md §2

export async function uploadMedia(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const session = await requirePermission("media:upload");

  return toFormState(async () => {
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0)
      throw new UserError("No file provided");

    if (!ALLOWED_MIME_TYPES.includes(file.type))
      throw new UserError(
        `Unsupported file type "${file.type}". Allowed: ${ALLOWED_MIME_TYPES.join(", ")}`,
      );

    if (file.size > MAX_FILE_SIZE_BYTES)
      throw new UserError(
        `File is too large (${(file.size / 1024 / 1024).toFixed(1)} MB). Max is ${MAX_FILE_SIZE_BYTES / 1024 / 1024} MB.`,
      );

    const blob = await put(file.name, file, {
      access: "public",
      addRandomSuffix: true,
    });

    await prisma.media.create({
      data: {
        filename: file.name,
        url: blob.url,
        mimeType: file.type,
        size: file.size,
        alt: String(formData.get("alt") ?? "").trim() || null,
        uploaderId: session.user.id,
      },
    });

    revalidatePath("/admin/media");
  });
}

/**
 * docs/UPLOAD_REFERENCES_PLAN.md §3: refused (shown beside the image)
 * while anything uses it. The row goes first and the file after the
 * commit: a file left behind costs storage, while a row whose file is
 * gone would be an image that's broken everywhere it's used.
 */
export async function deleteMedia(mediaId: string): Promise<FormState> {
  await requirePermission("media:delete");

  let url = "";
  const state = await toFormState(async () => {
    ({ url } = await deleteMediaRow(mediaId));
  });
  if (state.error) return state;

  // Only files on Vercel Blob: a row pointing anywhere else (e2e test
  // rows use a path on this site) must never send a delete to the store.
  if (!isBlobUrl(url)) {
    console.warn(`Media ${mediaId}: not a Blob URL, no file to delete`, url);
  } else {
    try {
      await del(url);
    } catch (error) {
      // Nothing references the file any more; it's only storage.
      console.error(`Media ${mediaId}: row deleted, file not`, url, error);
    }
  }

  revalidatePath("/admin/media");
  return state;
}
