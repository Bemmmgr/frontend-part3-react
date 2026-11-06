import { describe, expect, it } from "vitest";
import { getVisibleCabins } from "./cabinTableModel";
import { cabin } from "../../test/cabinFixtures";

const rows = Object.freeze([
  Object.freeze(cabin({ id: 3, name: "10", regularPrice: 300, maxCapacity: 6, discount: 20 })),
  Object.freeze(cabin({ id: 1, name: "2", regularPrice: 100, maxCapacity: 2, discount: 0 })),
  Object.freeze(cabin({ id: 2, name: "alpha", regularPrice: 200, maxCapacity: 4, discount: null })),
  Object.freeze(cabin({ id: 4, name: null, regularPrice: null, maxCapacity: null, discount: null })),
]);

describe("Cabins filtering and sorting", () => {
  it.each([
    ["name-asc", [1, 3, 2, 4]],
    ["name-desc", [2, 3, 1, 4]],
    ["regularPrice-asc", [1, 2, 3, 4]],
    ["regularPrice-desc", [3, 2, 1, 4]],
    ["maxCapacity-asc", [1, 2, 3, 4]],
    ["maxCapacity-desc", [3, 2, 1, 4]],
  ])("sorts %s with missing values last", (sort, ids) => {
    expect(getVisibleCabins(rows, "all", sort).map((row) => row.id)).toEqual(ids);
  });

  it.each([null, "", "startDate-asc", "name-sideways", "__proto__-desc"])(
    "falls back to name ascending for %s",
    (sort) => {
      expect(getVisibleCabins(rows, "unknown-filter", sort).map((row) => row.id))
        .toEqual([1, 3, 2, 4]);
    },
  );

  it("keeps unknown discounts distinct from zero and positive discounts", () => {
    expect(getVisibleCabins(rows, "no-discount", null).map((row) => row.id)).toEqual([1]);
    expect(getVisibleCabins(rows, "with-discount", null).map((row) => row.id)).toEqual([3]);
    expect(getVisibleCabins(rows, "all", null)).toHaveLength(4);
  });

  it("never mutates cached rows or their array", () => {
    const result = getVisibleCabins(rows, "all", "name-asc");
    expect(result).not.toBe(rows);
    expect(rows.map((row) => row.id)).toEqual([3, 1, 2, 4]);
    expect(result[0]).toBe(rows[1]);
  });

  it("uses ID order for ties and handles no matches", () => {
    const tied = [cabin({ id: 9 }), cabin({ id: 2 })];
    expect(getVisibleCabins(tied, null, "name-desc").map((row) => row.id)).toEqual([2, 9]);
    expect(getVisibleCabins(tied, "with-discount", null)).toEqual([]);
  });
});
