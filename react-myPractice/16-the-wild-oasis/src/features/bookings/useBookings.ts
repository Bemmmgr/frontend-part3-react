import { useEffect, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { getBookings } from "../../services/apiBookingReads";
import { PAGE_SIZE } from "../../utils/constants";
import { parseBookingQuery } from "./bookingQuery";
import type { BookingListResult } from "./bookingTypes";

export function useBookings() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const { filter, sortBy, page } = useMemo(
    () => parseBookingQuery(searchParams), [searchParams],
  );
  const query = useQuery<BookingListResult, Error>({
    queryKey: ["bookings", filter, sortBy, page],
    queryFn: () => getBookings({ filter, sortBy, page }),
  });
  const count = query.data?.count;
  const lastPage = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));
  const isPageOutOfRange = query.isSuccess && page > lastPage;

  useEffect(() => {
    // Keep controls, cache key and request parameters in sync, preserving other params.
    const next = new URLSearchParams(searchParams);
    if (next.has("status")) next.set("status", filter?.value ?? "all");
    if (next.has("sortBy")) next.set("sortBy", `${sortBy.field}-${sortBy.direction}`);
    if (next.has("page") || isPageOutOfRange)
      next.set("page", String(isPageOutOfRange ? lastPage : page));
    if (next.toString() !== searchParams.toString())
      setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams, filter, sortBy, page, isPageOutOfRange, lastPage]);

  useEffect(() => {
    if (!query.isSuccess || isPageOutOfRange || count === undefined) return;
    const pageCount = Math.ceil(count / PAGE_SIZE);
    for (const neighbor of [page - 1, page + 1]) {
      if (neighbor < 1 || neighbor > pageCount) continue;
      void queryClient.prefetchQuery({
        queryKey: ["bookings", filter, sortBy, neighbor],
        queryFn: () => getBookings({ filter, sortBy, page: neighbor }),
        staleTime: 30_000,
      });
    }
  }, [queryClient, query.isSuccess, isPageOutOfRange, count, filter, sortBy, page]);

  return {
    bookings: query.data?.data,
    count,
    page,
    isLoading: query.isLoading || isPageOutOfRange,
    error: query.error,
    isError: query.isError,
    isFetching: query.isFetching,
    refetch: query.refetch,
  };
}
