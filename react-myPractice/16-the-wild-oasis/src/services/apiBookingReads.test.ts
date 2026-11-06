import { beforeEach, describe, expect, it, vi } from "vitest";
import { getBooking, getBookings } from "./apiBookingReads";
import * as legacy from "./apiBookings";
import { bookingDetail, bookingListItem } from "../test/bookingFixtures";
import { supabaseQuery } from "../test/supabaseQuery";
import type { BookingListQuery } from "../features/bookings/bookingTypes";

const db = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("./supabase", () => ({ default: { from: db.from } }));
beforeEach(() => db.from.mockReset());
const input: BookingListQuery = {
  filter: { field: "status", value: "checked-in" },
  sortBy: { field: "totalPrice", direction: "desc" }, page: 2,
};

describe("list API and compatibility exports", () => {
  it("preserves exports, exact count, range, filter and deterministic ordering", async () => {
    const row = bookingListItem();
    const query = supabaseQuery({ data: [row], error: null, count: 6 });
    db.from.mockReturnValue(query);
    expect(legacy.getBookings).toBe(getBookings);
    expect(legacy.getBooking).toBe(getBooking);
    expect(await getBookings(input)).toEqual({ data: [row], count: 6 });
    expect(query.select).toHaveBeenCalledWith(expect.stringContaining("guests(fullName,email)"), { count: "exact" });
    expect(query.eq).toHaveBeenCalledWith("status", "checked-in");
    expect(query.range).toHaveBeenCalledWith(5, 9);
    expect(query.order.mock.calls).toEqual([
      ["totalPrice", { ascending: false, nullsFirst: false }],
      ["id", { ascending: true }],
    ]);
  });
  it("recovers a 416 range using a filtered count, without treating it as an empty database", async () => {
    const range = supabaseQuery({ data: null, error: { code: "PGRST103" }, count: null });
    const count = supabaseQuery({ data: null, error: null, count: 6 });
    db.from.mockReturnValueOnce(range).mockReturnValueOnce(count);
    expect(await getBookings({ ...input, page: 99 })).toEqual({ data: [], count: 6 });
    expect(count.select).toHaveBeenCalledWith("id", { count: "exact", head: true });
    expect(count.eq).toHaveBeenCalledWith("status", "checked-in");
  });
  it("propagates errors from count recovery", async () => {
    db.from.mockReturnValueOnce(supabaseQuery({ error: { code: "PGRST103" } }))
      .mockReturnValueOnce(supabaseQuery({ error: { message: "offline" } }));
    await expect(getBookings(input)).rejects.toThrow("could not be loaded");
  });
  it("does not hide unrelated server failures as zero results", async () => {
    db.from.mockReturnValue(supabaseQuery({ data: null, error: { code: "42501" }, count: null }));
    await expect(getBookings(input)).rejects.toMatchObject({ code: "load" });
    expect(db.from).toHaveBeenCalledTimes(1);
  });
  it("rejects an invalid page before calling Supabase", async () => {
    await expect(getBookings({ ...input, page: -1 })).rejects.toThrow("Invalid booking query");
    expect(db.from).not.toHaveBeenCalled();
  });
});

describe("detail API", () => {
  it("returns the full detail model and uses a validated numeric ID", async () => {
    const query = supabaseQuery({ data: bookingDetail(), error: null });
    db.from.mockReturnValue(query);
    expect(await getBooking("42")).toEqual(bookingDetail());
    expect(query.eq).toHaveBeenCalledWith("id", 42);
    expect(query.maybeSingle).toHaveBeenCalledOnce();
  });
  it("rejects invalid IDs without making a request", async () => {
    await expect(getBooking("1e2")).rejects.toMatchObject({ code: "invalid-id" });
    expect(db.from).not.toHaveBeenCalled();
  });
  it("distinguishes no accessible row from a failed request", async () => {
    db.from.mockReturnValueOnce(supabaseQuery({ data: null, error: null }))
      .mockReturnValueOnce(supabaseQuery({ data: null, error: { message: "offline" } }));
    await expect(getBooking(42)).rejects.toMatchObject({ code: "not-found" });
    await expect(getBooking(42)).rejects.toMatchObject({ code: "load" });
  });
});

describe("unchanged Dashboard/activity projections", () => {
  it.each([
    ["bookings", "created_at, totalPrice, extrasPrice"],
    ["stays", "*, guests(fullName)"],
    ["today", "*, guests(fullName, nationality, countryFlag)"],
  ])("keeps %s data and select shape", async (kind, select) => {
    const data = [{ created_at: "2026-11-01", totalPrice: 42 }];
    const query = supabaseQuery({ data, error: null });
    db.from.mockReturnValue(query);
    const result = kind === "bookings" ? await legacy.getBookingsAfterDate("2026-11-01")
      : kind === "stays" ? await legacy.getStaysAfterDate("2026-11-01")
      : await legacy.getStaysTodayActivity();
    expect(result).toBe(data);
    expect(query.select).toHaveBeenCalledWith(select);
  });
});
