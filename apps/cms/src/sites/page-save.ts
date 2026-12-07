// Saving a page's edit form (docs/ADMIN_UI_PLAN.md §5, §6).
//
// savePageContent writes the page and every block in one transaction.
// Blocks keep their rows by id (so a block's identity survives a
// reorder), take their position as their order, and a block left out of
// the form is deleted. An id that isn't one of this page's blocks (from
// a restored version whose block was deleted since) makes a new block:
// another page's rows are never touched. Every block is checked against
// its config and the site's blocks before anything is written;
// references are checked and locked inside the transaction.
//
// savePageDraft stores the form as a DRAFT version only, checked with
// `required` relaxed. publishPage is savePageContent plus the status and
// a PUBLISHED version, in the same transaction.

import { Prisma } from "@prisma/client";
import { blockConfigs, isBlockKey } from "@/components/blocks/configs";
import { validateBlockData } from "@/lib/block-validation";
import { UserError } from "@/lib/form-errors";
import { prisma } from "@/lib/prisma";
import { assertReferencesExist } from "@/lib/references";
import { saveVersion } from "@/lib/versions";
import type { PageInput } from "./page-form";

type SaveOptions = { allowedBlocks: readonly string[] };
type VersionOptions = SaveOptions & { authorId: string | null };

function blockError(i: number, name: string, message: string): UserError {
  return new UserError(`Block ${i + 1} (${name}): ${message}`);
}

/** Each block checked against its config and the site, or a UserError. */
function checkBlocks(
  input: PageInput,
  { allowedBlocks }: SaveOptions,
  draft: boolean,
) {
  return input.blocks.map((block, i) => {
    if (!isBlockKey(block.component)) {
      throw blockError(i, block.component, "this block no longer exists");
    }
    const key = block.component;
    const { name } = blockConfigs[key];
    const result = validateBlockData(blockConfigs[key], block.data, { draft });
    if (!result.ok) throw blockError(i, name, result.message);
    if (!allowedBlocks.includes(key)) {
      throw new UserError(`"${name}" blocks aren't used on this site`);
    }
    return { ...block, key };
  });
}

/** The form as a version stores it. */
function snapshotOf(input: PageInput): Prisma.InputJsonObject {
  return {
    title: input.title,
    slug: input.slug,
    seoTitle: input.seoTitle,
    seoDesc: input.seoDesc,
    blocks: input.blocks.map((block) => ({
      ...(block.id && { id: block.id }),
      component: block.component,
      data: block.data as Prisma.InputJsonObject,
      hidden: block.hidden,
    })),
  };
}

export async function savePageContent(
  pageId: string,
  input: PageInput,
  options: SaveOptions,
  /** Publishing: also sets the status and stores a PUBLISHED version. */
  publish?: { authorId: string | null },
): Promise<void> {
  const blocks = checkBlocks(input, options, false);

  // Component rows exist for Block.componentId, named as in code.
  const components = new Map<string, string>();
  for (const key of new Set(blocks.map((block) => block.key))) {
    const { name, description } = blockConfigs[key];
    const row = await prisma.component.upsert({
      where: { key },
      update: { name, description },
      create: { key, name, description },
    });
    components.set(key, row.id);
  }

  try {
    await prisma.$transaction(async (tx) => {
      const page = await tx.page.update({
        where: { id: pageId },
        data: {
          title: input.title,
          slug: input.slug,
          seoTitle: input.seoTitle,
          seoDesc: input.seoDesc,
          ...(publish && { status: "PUBLISHED" as const }),
        },
        select: { siteId: true },
      });

      const existing = new Set(
        (
          await tx.block.findMany({ where: { pageId }, select: { id: true } })
        ).map((block) => block.id),
      );
      for (const [i, block] of blocks.entries()) {
        try {
          await assertReferencesExist(
            tx,
            blockConfigs[block.key].fields,
            block.data,
            page.siteId,
          );
        } catch (error) {
          if (!(error instanceof UserError)) throw error;
          throw blockError(i, blockConfigs[block.key].name, error.message);
        }
      }

      const ownId = (id: string | undefined) =>
        id !== undefined && existing.has(id) ? id : undefined;
      const kept = blocks.flatMap((block) => {
        const id = ownId(block.id);
        return id ? [id] : [];
      });
      await tx.block.deleteMany({ where: { pageId, id: { notIn: kept } } });
      for (const [order, block] of blocks.entries()) {
        const data = {
          order,
          hidden: block.hidden,
          data: block.data as Prisma.InputJsonObject,
          componentId: components.get(block.key)!,
        };
        const id = ownId(block.id);
        if (id) await tx.block.update({ where: { id }, data });
        else await tx.block.create({ data: { ...data, pageId } });
      }

      if (publish) {
        await saveVersion(
          tx,
          { pageId },
          "PUBLISHED",
          snapshotOf(input),
          publish.authorId,
        );
      }
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new UserError(
        `A page with the slug "${input.slug}" already exists`,
      );
    }
    throw error;
  }
}

/** Stores the form as a draft; the page and its blocks are unchanged. */
export async function savePageDraft(
  pageId: string,
  input: PageInput,
  { authorId, ...options }: VersionOptions,
): Promise<void> {
  checkBlocks(input, options, true);
  await saveVersion(prisma, { pageId }, "DRAFT", snapshotOf(input), authorId);
}

/** Writes the form live: rows, status PUBLISHED and a version, together. */
export function publishPage(
  pageId: string,
  input: PageInput,
  { authorId, ...options }: VersionOptions,
): Promise<void> {
  return savePageContent(pageId, input, options, { authorId });
}
