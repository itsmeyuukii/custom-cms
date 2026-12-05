// docs/UPLOAD_REFERENCES_PLAN.md §4: the picker offers the newest images,
// plus whichever ones the document already uses.

import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { mediaOptions } from "./options";

const tag = randomUUID().slice(0, 8);
let user = "";
const ids: Record<string, string> = {};

// Far in the future, so these are the newest images whatever else the
// test database holds.
async function image(key: string, year: number) {
  const media = await prisma.media.create({
    data: {
      filename: `${key}-${tag}.png`,
      url: `https://example.invalid/${key}-${tag}.png`,
      mimeType: "image/png",
      size: 1,
      alt: key === "b" ? "Bee" : null,
      uploaderId: user,
      createdAt: new Date(Date.UTC(year, 0, 1)),
    },
  });
  ids[key] = media.id;
}

beforeAll(async () => {
  user = (
    await prisma.user.create({ data: { email: `opts-${tag}@test.invalid` } })
  ).id;
  await image("a", 2101);
  await image("b", 2102);
  await image("c", 2103);
});

afterAll(async () => {
  await prisma.media.deleteMany({ where: { uploaderId: user } });
  await prisma.user.deleteMany({ where: { id: user } });
});

const cover = [{ name: "cover", type: "upload" as const }];

describe("mediaOptions", () => {
  it("lists the newest images first, up to the limit", async () => {
    expect(await mediaOptions(cover, {}, { limit: 2 })).toEqual([
      {
        id: ids.c,
        url: `https://example.invalid/c-${tag}.png`,
        filename: `c-${tag}.png`,
        alt: null,
      },
      {
        id: ids.b,
        url: `https://example.invalid/b-${tag}.png`,
        filename: `b-${tag}.png`,
        alt: "Bee",
      },
    ]);
  });

  it("keeps an image the data uses, past the limit", async () => {
    const options = await mediaOptions(cover, { cover: ids.a }, { limit: 1 });

    expect(options.map((option) => option.id)).toEqual([ids.c, ids.a]);
  });

  it("offers nothing without a top-level upload field", async () => {
    expect(
      await mediaOptions([
        { name: "title", type: "text" },
        {
          name: "rows",
          type: "array",
          fields: [{ name: "image", type: "upload" }],
        },
      ]),
    ).toEqual([]);
  });
});
