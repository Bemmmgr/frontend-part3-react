import { describe, expect, it } from "vitest";
import { parseBookingDetail, parseBookingList } from "./bookingSchema";
import { bookingDetail, bookingListItem } from "../test/bookingFixtures";

describe("booking read models", () => {
  it("accepts the list projection without requiring detail-only fields", () => {
    const row = bookingListItem({ cabins: null, guests: null, status: "custom-status" });
    expect(parseBookingList([row], 1)).toEqual({ data: [row], count: 1 });
    expect(() => parseBookingDetail(row)).toThrow("invalid schema");
  });
  it("retains all nullable booking fields and nullable relations in detail", () => {
    const row = bookingDetail({
      startDate: null, endDate: null, numNights: null, numGuests: null,
      cabinPrice: null, extrasPrice: null, totalPrice: null, status: null,
      hasBreakfast: null, isPaid: null, observations: null,
      cabinId: null, guestId: null, cabins: null, guests: null,
    });
    expect(parseBookingDetail(row)).toEqual(row);
  });
  it("preserves full related rows for existing JS consumers", () => {
    expect(parseBookingDetail(bookingDetail())).toEqual(bookingDetail());
  });
  it.each([null, undefined, -1, 1.5, "5", Infinity])("rejects invalid exact counts: %s", (count) => {
    expect(() => parseBookingList([], count)).toThrow("invalid schema");
  });
  it.each([
    { guests: [] }, { cabins: [] }, { totalPrice: "20" }, { totalPrice: NaN },
    { numGuests: 40000 }, { id: Number.MAX_SAFE_INTEGER + 1 },
    { startDate: 123 }, { status: undefined },
  ])("rejects malformed list data: %j", (change) => {
    expect(() => parseBookingList([{ ...bookingListItem(), ...change }], 1)).toThrow("invalid schema");
  });
  it.each([
    { hasBreakfast: 0 }, { isPaid: "true" }, { cabinId: "1" },
    { guests: { fullName: "only a summary" } },
    { cabins: { name: "only a summary" } },
  ])("rejects malformed detail data: %j", (change) => {
    expect(() => parseBookingDetail({ ...bookingDetail(), ...change })).toThrow("invalid schema");
  });
});
