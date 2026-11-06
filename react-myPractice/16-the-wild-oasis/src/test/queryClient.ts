import { QueryClient } from "@tanstack/react-query";

export function testQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, cacheTime: Infinity, refetchOnWindowFocus: false } },
    logger: { log: console.log, warn: console.warn, error: () => {} },
  });
}
