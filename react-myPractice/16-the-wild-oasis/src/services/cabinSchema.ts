import type { Cabin } from "../features/cabins/cabinTypes";

function isNullableText(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function isNullableSmallint(value: unknown): value is number | null {
  return (
    value === null ||
    (typeof value === "number" &&
      Number.isInteger(value) &&
      value >= -32768 &&
      value <= 32767)
  );
}

export function isCabin(value: unknown): value is Cabin {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "number" &&
    Number.isSafeInteger(value.id) &&
    "created_at" in value &&
    typeof value.created_at === "string" &&
    "name" in value &&
    isNullableText(value.name) &&
    "maxCapacity" in value &&
    isNullableSmallint(value.maxCapacity) &&
    "regularPrice" in value &&
    isNullableSmallint(value.regularPrice) &&
    "discount" in value &&
    isNullableSmallint(value.discount) &&
    "description" in value &&
    isNullableText(value.description) &&
    "image" in value &&
    isNullableText(value.image)
  );
}

// The shared Supabase client remains JS. Validate its response before caching it.
// Reject unsafe bigint IDs rather than silently issuing actions for a rounded ID.
export function parseCabins(value: unknown): Cabin[] {
  if (!Array.isArray(value) || !value.every(isCabin)) {
    throw new Error("Cabins response has an invalid schema");
  }
  return value;
}
