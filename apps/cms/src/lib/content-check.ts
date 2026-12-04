// Stored-content check (docs/TYPED_CONFIG_PLAN.md §5). Block and
// collection field configs live in code, so stored data can drift from
// them: a renamed prop, a stricter rule, a removed block. Writes are
// validated, reads aren't, so this checks every stored Block and
// Document against the current configs and lists what fails. It runs
// in CI and in the Vercel build (`npm run check:content`), so a deploy
// whose code doesn't match the data never goes live.

import { isBlockKey, blockConfigs } from "@/components/blocks/configs";
import { collectionRegistry } from "@/collections/registry";
import { validateDocumentData } from "@/collections/validation";
import { validateBlockData } from "@/fields/validation";
import { prisma } from "./prisma";

export type ContentProblem =
  | {
      kind: "block";
      id: string;
      pageId: string;
      component: string;
      message: string;
    }
  | { kind: "document"; id: string; collection: string; message: string };

const BATCH_SIZE = 500;

function blockProblem(key: string, data: unknown): string | undefined {
  if (!isBlockKey(key)) return `Unknown component "${key}"`;
  const result = validateBlockData(blockConfigs[key], data);
  return result.ok ? undefined : result.message;
}

function documentProblem(collection: string, data: unknown) {
  if (!Object.hasOwn(collectionRegistry, collection)) {
    return `Unknown collection "${collection}"`;
  }
  const result = validateDocumentData(collectionRegistry[collection], data);
  return result.ok ? undefined : result.message;
}

/** Every stored Block and Document (any status) that fails its config. */
export async function checkStoredContent(): Promise<ContentProblem[]> {
  const problems: ContentProblem[] = [];

  for (let cursor: string | undefined; ;) {
    const blocks = await prisma.block.findMany({
      select: { id: true, pageId: true, data: true, component: true },
      orderBy: { id: "asc" },
      take: BATCH_SIZE,
      ...(cursor && { cursor: { id: cursor }, skip: 1 }),
    });
    for (const block of blocks) {
      const message = blockProblem(block.component.key, block.data);
      if (message) {
        problems.push({
          kind: "block",
          id: block.id,
          pageId: block.pageId,
          component: block.component.key,
          message,
        });
      }
    }
    if (blocks.length < BATCH_SIZE) break;
    cursor = blocks[blocks.length - 1].id;
  }

  for (let cursor: string | undefined; ;) {
    const documents = await prisma.document.findMany({
      select: { id: true, collection: true, data: true },
      orderBy: { id: "asc" },
      take: BATCH_SIZE,
      ...(cursor && { cursor: { id: cursor }, skip: 1 }),
    });
    for (const document of documents) {
      const message = documentProblem(document.collection, document.data);
      if (message) {
        problems.push({
          kind: "document",
          id: document.id,
          collection: document.collection,
          message,
        });
      }
    }
    if (documents.length < BATCH_SIZE) break;
    cursor = documents[documents.length - 1].id;
  }

  return problems;
}
