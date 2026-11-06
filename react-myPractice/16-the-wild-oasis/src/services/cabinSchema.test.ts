import { describe, expect, it } from "vitest";
import { parseCabins } from "./cabinSchema";
import { cabin } from "../test/cabinFixtures";

describe("Cabins response boundary", () => {
  it("accepts an empty result and preserves the six nullable database fields", () => {
    expect(parseCabins([])).toEqual([]);
    const nullable = cabin({
      name: null,
      maxCapacity: null,
      regularPrice: null,
      discount: null,
      description: null,
      image: null,
    });
    expect(parseCabins([nullable])).toEqual([nullable]);
  });

  it.each([null, undefined, {}, [null], [cabin(), {}]])(
    "rejects a non-array or incomplete row: %j",
    (value) => {
      expect(() => parseCabins(value)).toThrow("invalid schema");
    },
  );

  it.each([
    { id: Number.MAX_SAFE_INTEGER + 1 },
    { id: "1" },
    { id: null },
    { created_at: null },
    { name: 1 },
    { maxCapacity: 1.5 },
    { regularPrice: "100" },
    { regularPrice: Infinity },
    { discount: NaN },
    { discount: 32768 },
    { description: undefined },
    { image: {} },
  ])("rejects invalid fields without coercion: %j", (invalid) => {
    expect(() => parseCabins([{ ...cabin(), ...invalid }])).toThrow(
      "invalid schema",
    );
  });
});
