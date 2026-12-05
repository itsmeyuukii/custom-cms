// docs/RELATIONSHIPS_PLAN.md open questions: list endpoints validate
// `page` and `pageSize` instead of passing NaN or negatives to Prisma.

import { describe, expect, it } from "vitest";
import { parsePagination } from "./pagination";

const parse = (query: string) => parsePagination(new URLSearchParams(query));

describe("parsePagination", () => {
  it("defaults to the first page of 10", () => {
    expect(parse("")).toEqual({ ok: true, page: 1, pageSize: 10 });
  });

  it("reads both and caps pageSize at 100", () => {
    expect(parse("page=3&pageSize=20")).toEqual({
      ok: true,
      page: 3,
      pageSize: 20,
    });
    expect(parse("pageSize=500")).toEqual({
      ok: true,
      page: 1,
      pageSize: 100,
    });
  });

  it.each(["page=abc", "page=0", "page=-1", "page=1.5", "page=", "page=1e3"])(
    "refuses %s",
    (query) => {
      expect(parse(query)).toEqual({
        ok: false,
        message: '"page" must be a whole number of 1 or more',
      });
    },
  );

  it.each(["pageSize=abc", "pageSize=0", "pageSize=-5"])(
    "refuses %s",
    (query) => {
      expect(parse(query)).toEqual({
        ok: false,
        message: '"pageSize" must be a whole number of 1 or more',
      });
    },
  );
});
