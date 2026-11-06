import { vi } from "vitest";

// A thenable fluent query double. Tests can inspect SQL-builder arguments.
export function supabaseQuery(result: unknown) {
  const promise = Promise.resolve(result);
  const query = {
    select: vi.fn(), eq: vi.fn(), order: vi.fn(), range: vi.fn(),
    maybeSingle: vi.fn(), gte: vi.fn(), lte: vi.fn(), or: vi.fn(),
    then: promise.then.bind(promise),
  };
  for (const method of [
    query.select, query.eq, query.order, query.range, query.maybeSingle,
    query.gte, query.lte, query.or,
  ]) method.mockReturnValue(query);
  return query;
}
