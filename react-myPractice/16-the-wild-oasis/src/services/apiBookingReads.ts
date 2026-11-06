import supabase from "./supabase";
import { PAGE_SIZE } from "../utils/constants";
import { isBookingPage, isKnownBookingStatus, parseBookingId } from "../features/bookings/bookingQuery";
import type { BookingDetailData, BookingListQuery, BookingListResult } from "../features/bookings/bookingTypes";
import { parseBookingCount, parseBookingDetail, parseBookingList } from "./bookingSchema";
import { BookingReadError } from "./bookingReadError";

export async function getBookings({ filter, sortBy, page }: BookingListQuery): Promise<BookingListResult> {
  // Check public JS callers as well as URL-derived inputs. No dynamic query methods.
  if (!isBookingPage(page) ||
      !sortBy || !["startDate", "totalPrice"].includes(sortBy.field) ||
      !["asc", "desc"].includes(sortBy.direction) ||
      (filter !== null && (filter?.field !== "status" || !isKnownBookingStatus(filter.value))))
    throw new BookingReadError("load", "Invalid booking query");

  let query = supabase.from("bookings").select(
    "id, created_at, startDate, endDate, numNights, numGuests, status, totalPrice, cabins(name), guests(fullName,email)",
    { count: "exact" },
  );
  if (filter) query = query.eq("status", filter.value);
  query = query
    .order(sortBy.field, { ascending: sortBy.direction === "asc", nullsFirst: false })
    .order("id", { ascending: true });
  const from = (page - 1) * PAGE_SIZE;
  const { data, error, count } = await query.range(from, from + PAGE_SIZE - 1);

  if (error?.code === "PGRST103") {
    // An out-of-range request may have no count. Recover it with the SAME filter.
    let countQuery = supabase.from("bookings").select("id", { count: "exact", head: true });
    if (filter) countQuery = countQuery.eq("status", filter.value);
    const result = await countQuery;
    if (result.error) throw new BookingReadError("load", "Bookings could not be loaded");
    const total = parseBookingCount(result.count);
    if (page <= Math.max(1, Math.ceil(total / PAGE_SIZE)))
      throw new BookingReadError("load", "Bookings could not be loaded");
    return { data: [], count: total };
  }
  if (error) throw new BookingReadError("load", "Bookings could not be loaded");
  return parseBookingList(data, count);
}

export async function getBooking(value: string | number | undefined): Promise<BookingDetailData> {
  const id = parseBookingId(value);
  if (id === null) throw new BookingReadError("invalid-id", "Invalid booking ID");
  const { data, error } = await supabase.from("bookings")
    .select("*, cabins(*), guests(*)").eq("id", id).maybeSingle();
  if (error) throw new BookingReadError("load", "Booking could not be loaded");
  if (data === null)
    throw new BookingReadError("not-found", "Booking not found or not accessible");
  return parseBookingDetail(data);
}
