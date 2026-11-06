import { PAGE_SIZE } from "../../utils/constants";
import type { BookingListQuery, KnownBookingStatus } from "./bookingTypes";

export function isKnownBookingStatus(value: unknown): value is KnownBookingStatus {
  return value === "unconfirmed" || value === "checked-in" || value === "checked-out";
}

export function parseBookingId(value: unknown): number | null {
  if (typeof value !== "number" && (typeof value !== "string" || !/^\d+$/.test(value)))
    return null;
  const result = Number(value);
  return Number.isSafeInteger(result) && result > 0 ? result : null;
}

export function isBookingPage(page: number): boolean {
  return Number.isSafeInteger(page) && page > 0 &&
    Number.isSafeInteger(page * PAGE_SIZE);
}

export function parseBookingQuery(params: URLSearchParams): BookingListQuery {
  const status = params.get("status");
  const sort = params.get("sortBy");
  const page = parseBookingId(params.get("page"));
  return {
    filter: isKnownBookingStatus(status) ? { field: "status", value: status } : null,
    sortBy: {
      field: sort === "totalPrice-asc" || sort === "totalPrice-desc" ? "totalPrice" : "startDate",
      direction: sort === "startDate-asc" || sort === "totalPrice-asc" ? "asc" : "desc",
    },
    page: page !== null && isBookingPage(page) ? page : 1,
  };
}
