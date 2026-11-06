import type {
  BookingDetailData,
  BookingListItem,
  BookingListResult,
  Guest,
} from "../features/bookings/bookingTypes";
import { isCabin } from "./cabinSchema";
import { BookingReadError } from "./bookingReadError";

function invalid(): never {
  throw new BookingReadError("invalid-data", "Booking response has an invalid schema");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function record(value: unknown): Record<string, unknown> {
  if (!isRecord(value)) return invalid();
  return value;
}

function text(value: unknown): string {
  return typeof value === "string" ? value : invalid();
}
function nullableText(value: unknown): string | null {
  return value === null ? null : text(value);
}
function id(value: unknown): number {
  return typeof value === "number" && Number.isSafeInteger(value) ? value : invalid();
}
function amount(value: unknown): number | null {
  return value === null || (typeof value === "number" && Number.isFinite(value))
    ? value
    : invalid();
}
function smallint(value: unknown): number | null {
  if (value === null) return null;
  const number = id(value);
  return number >= -32768 && number <= 32767 ? number : invalid();
}
function boolean(value: unknown): boolean | null {
  return value === null || typeof value === "boolean" ? value : invalid();
}

function core(row: Record<string, unknown>) {
  return {
    id: id(row.id),
    created_at: text(row.created_at),
    startDate: nullableText(row.startDate),
    endDate: nullableText(row.endDate),
    numNights: smallint(row.numNights),
    numGuests: smallint(row.numGuests),
    status: nullableText(row.status),
    totalPrice: amount(row.totalPrice),
  };
}

function listItem(value: unknown): BookingListItem {
  const row = record(value);
  const cabin = row.cabins === null ? null : record(row.cabins);
  const guest = row.guests === null ? null : record(row.guests);
  return {
    ...core(row),
    cabins: cabin === null ? null : { name: nullableText(cabin.name) },
    guests: guest === null ? null : {
      fullName: nullableText(guest.fullName),
      email: nullableText(guest.email),
    },
  };
}

function guest(value: unknown): Guest {
  const row = record(value);
  return {
    id: id(row.id),
    created_at: text(row.created_at),
    fullName: nullableText(row.fullName),
    email: nullableText(row.email),
    nationalID: nullableText(row.nationalID),
    nationality: nullableText(row.nationality),
    countryFlag: nullableText(row.countryFlag),
  };
}

export function parseBookingCount(value: unknown): number {
  const count = id(value);
  return count >= 0 ? count : invalid();
}

export function parseBookingList(data: unknown, count: unknown): BookingListResult {
  if (!Array.isArray(data)) return invalid();
  return { data: data.map(listItem), count: parseBookingCount(count) };
}

export function parseBookingDetail(value: unknown): BookingDetailData {
  const row = record(value);
  if (row.cabins !== null && !isCabin(row.cabins)) return invalid();
  return {
    ...core(row),
    cabinPrice: amount(row.cabinPrice),
    extrasPrice: amount(row.extrasPrice),
    hasBreakfast: boolean(row.hasBreakfast),
    isPaid: boolean(row.isPaid),
    observations: nullableText(row.observations),
    cabinId: row.cabinId === null ? null : id(row.cabinId),
    guestId: row.guestId === null ? null : id(row.guestId),
    cabins: row.cabins,
    guests: row.guests === null ? null : guest(row.guests),
  };
}
