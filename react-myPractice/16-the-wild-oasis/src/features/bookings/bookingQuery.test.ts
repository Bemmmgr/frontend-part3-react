import { describe, expect, it } from "vitest";
import { parseBookingId, parseBookingQuery } from "./bookingQuery";
import { bookingAmount, bookingDate, bookingRelativeDate } from "./bookingDisplay";

describe("booking route inputs", () => {
  it.each(["", "0", "-1", "1.5", "NaN", "Infinity", "1e2", "9007199254740992", null, undefined])(
    "rejects invalid detail ID %s", (value) => expect(parseBookingId(value)).toBeNull(),
  );
  it("accepts safe numeric/string IDs without using coercive URL formats", () => {
    expect(parseBookingId("0042")).toBe(42);
    expect(parseBookingId(42)).toBe(42);
    expect(parseBookingId(" 42 ")).toBeNull();
  });
  it.each(["-1", "0", "1.5", "NaN", "1e2", "9007199254740991"])(
    "normalizes invalid list page %s to 1", (page) => {
      expect(parseBookingQuery(new URLSearchParams({ page })).page).toBe(1);
    },
  );
  it("whitelists status/sort and defaults unknown input", () => {
    expect(parseBookingQuery(new URLSearchParams("status=bad&sortBy=guestId-asc&page=2"))).toEqual({
      filter: null, sortBy: { field: "startDate", direction: "desc" }, page: 2,
    });
    expect(parseBookingQuery(new URLSearchParams("status=checked-in&sortBy=totalPrice-asc&page=3"))).toEqual({
      filter: { field: "status", value: "checked-in" },
      sortBy: { field: "totalPrice", direction: "asc" }, page: 3,
    });
  });
});

describe("nullable booking display", () => {
  it.each([null, "", "invalid-date", "2026-99-99"])("does not format invalid date %s", (value) => {
    expect(bookingDate(value)).toBe("Date unavailable");
    expect(bookingRelativeDate(value)).toBe("Date unavailable");
  });
  it("does not turn unknown money into zero", () => {
    expect(bookingAmount(null)).toBe("Unavailable");
    expect(bookingAmount(0)).toBe("$0.00");
  });
});
