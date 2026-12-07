import { describe, expect, it } from "vitest";
import { snapshotBlocks } from "./preview";

describe("snapshotBlocks", () => {
  it("turns a draft snapshot's blocks into renderable blocks", () => {
    expect(
      snapshotBlocks({
        title: "Home",
        blocks: [
          { id: "b1", component: "hero", data: { heading: "Hi" } },
          { component: "card-grid", data: { cards: [] }, hidden: false },
        ],
      }),
    ).toEqual([
      { id: "b1", component: { key: "hero" }, data: { heading: "Hi" } },
      { id: "draft-1", component: { key: "card-grid" }, data: { cards: [] } },
    ]);
  });

  it("leaves out hidden blocks", () => {
    expect(
      snapshotBlocks({
        blocks: [
          { id: "b1", component: "hero", data: {}, hidden: true },
          { id: "b2", component: "hero", data: {} },
        ],
      }).map((block) => block.id),
    ).toEqual(["b2"]);
  });

  it("returns nothing for a snapshot without valid blocks", () => {
    expect(snapshotBlocks(null)).toEqual([]);
    expect(snapshotBlocks({ blocks: "nope" })).toEqual([]);
    expect(snapshotBlocks({ blocks: [null, { data: {} }] })).toEqual([]);
  });
});
