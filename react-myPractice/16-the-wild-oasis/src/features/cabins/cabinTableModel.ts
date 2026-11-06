import type { Cabin } from "./cabinTypes";

type Sort = {
  field: "name" | "regularPrice" | "maxCapacity";
  direction: 1 | -1;
};

function parseSort(value: string | null): Sort {
  switch (value) {
    case "name-desc":
      return { field: "name", direction: -1 };
    case "regularPrice-asc":
      return { field: "regularPrice", direction: 1 };
    case "regularPrice-desc":
      return { field: "regularPrice", direction: -1 };
    case "maxCapacity-asc":
      return { field: "maxCapacity", direction: 1 };
    case "maxCapacity-desc":
      return { field: "maxCapacity", direction: -1 };
    default:
      return { field: "name", direction: 1 };
  }
}

function compareNullable<T>(
  a: T | null,
  b: T | null,
  compare: (left: T, right: T) => number,
  direction: 1 | -1,
): number {
  // Unknown values stay last in both directions; null is not zero.
  if (a === null) return b === null ? 0 : 1;
  if (b === null) return -1;
  return compare(a, b) * direction;
}

const names = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

export function getVisibleCabins(
  cabins: readonly Cabin[],
  discount: string | null,
  sortBy: string | null,
): Cabin[] {
  const { field, direction } = parseSort(sortBy);
  // filter always creates a new array, including the unfiltered case.
  const visible = cabins.filter((cabin) => {
    if (discount === "no-discount") return cabin.discount === 0;
    if (discount === "with-discount")
      return cabin.discount !== null && cabin.discount > 0;
    return true;
  });

  return visible.sort((a, b) => {
    const comparison =
      field === "name"
        ? compareNullable(a.name, b.name, names.compare, direction)
        : compareNullable(a[field], b[field], (x, y) => x - y, direction);
    return comparison || a.id - b.id;
  });
}
