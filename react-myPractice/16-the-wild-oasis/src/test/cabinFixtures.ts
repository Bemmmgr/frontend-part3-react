import type { Cabin } from "../features/cabins/cabinTypes";

export function cabin(overrides: Partial<Cabin> = {}): Cabin {
  return {
    id: 1,
    created_at: "2026-11-06T10:00:00+00:00",
    name: "001",
    maxCapacity: 2,
    regularPrice: 100,
    discount: 0,
    description: "A quiet cabin",
    image: "https://example.test/cabin.jpg",
    ...overrides,
  };
}
