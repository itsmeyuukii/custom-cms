// Saving a page's edit form (docs/ADMIN_UI_PLAN.md §6, phase 4): its
// fields and every block, in one transaction. Blocks keep their rows by
// id (so a block's identity survives a reorder), take their position as
// their order, and a block left out of the form is deleted. Every block
// is checked against its config and the site's blocks before anything is
// written; references are checked and locked inside the transaction.

import { Prisma } from "@prisma/client";
import { blockConfigs } from "@/components/blocks/configs";
import { assertValidBlock } from "@/lib/block-validation";
import { UserError } from "@/lib/form-errors";
import { prisma } from "@/lib/prisma";
import { assertReferencesExist } from "@/lib/references";
import type { PageInput } from "./page-form";

function blockError(i: number, name: string, message: string): UserError {
  return new UserError(`Block ${i + 1} (${name}): ${message}`);
}

export async function savePageContent(
  pageId: string,
  input: PageInput,
  { allowedBlocks }: { allowedBlocks: readonly string[] },
): Promise<void> {
  // Checked up front: config and site, with the block's place in the error.
  const blocks = input.blocks.map((block, i) => {
    let key;
    try {
      key = assertValidBlock(block.component, block.data);
    } catch (error) {
      if (!(error instanceof UserError)) throw error;
      const name = Object.hasOwn(blockConfigs, block.component)
        ? blockConfigs[block.component as keyof typeof blockConfigs].name
        : block.component;
      throw blockError(
        i,
        name,
        error.message.replace(/^Invalid data for "[^"]*": /, ""),
      );
    }
    const { name } = blockConfigs[key];
    if (!allowedBlocks.includes(key)) {
      throw new UserError(`"${name}" blocks aren't used on this site`);
    }
    return { ...block, key };
  });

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
        },
        select: { siteId: true },
      });

      const existing = new Set(
        (
          await tx.block.findMany({ where: { pageId }, select: { id: true } })
        ).map((block) => block.id),
      );
      for (const [i, block] of blocks.entries()) {
        if (block.id !== undefined && !existing.has(block.id)) {
          throw new UserError(
            `Block ${i + 1} is no longer on this page. Reload and try again.`,
          );
        }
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

      const kept = blocks.flatMap((block) => (block.id ? [block.id] : []));
      await tx.block.deleteMany({ where: { pageId, id: { notIn: kept } } });
      for (const [order, block] of blocks.entries()) {
        const data = {
          order,
          hidden: block.hidden,
          data: block.data as Prisma.InputJsonObject,
          componentId: components.get(block.key)!,
        };
        if (block.id) {
          await tx.block.update({ where: { id: block.id }, data });
        } else {
          await tx.block.create({ data: { ...data, pageId } });
        }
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
