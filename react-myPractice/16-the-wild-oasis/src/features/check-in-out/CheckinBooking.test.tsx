import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CheckinBooking from "./CheckinBooking";
import { getBooking } from "../../services/apiBookingReads";
import { bookingDetail } from "../../test/bookingFixtures";
import { testQueryClient } from "../../test/queryClient";
import type { BookingDetailData } from "../bookings/bookingTypes";

vi.mock("../../services/apiBookingReads", () => ({ getBooking: vi.fn() }));
const mock = vi.hoisted(() => ({ checkin: vi.fn(), settings: vi.fn() }));
vi.mock("./useCheckin", () => ({
  useCheckin: () => ({ checkin: mock.checkin, isCheckingIn: false }),
}));
vi.mock("../settings/useSettings", () => ({ useSettings: mock.settings }));
let client = testQueryClient();
beforeEach(() => {
  client = testQueryClient();
  vi.mocked(getBooking).mockReset().mockResolvedValue(bookingDetail());
  mock.settings.mockReturnValue({ data: { breakfastPrice: 10 }, isLoading: false });
});
afterEach(() => client.clear());
function renderCheckin() {
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/checkin/42"]}>
        <Routes><Route path="/checkin/:bookingId" element={<CheckinBooking />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
describe("existing JS check-in caller", () => {
  it("handles detail errors and retries before accessing booking fields", async () => {
    vi.mocked(getBooking).mockRejectedValueOnce(new Error("offline"));
    renderCheckin();
    await screen.findByRole("alert");
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await screen.findByRole("heading", { name: "Check in booking #42" });
  });
  const incomplete: Partial<BookingDetailData>[] = [
    { guests: null }, { cabins: null }, { totalPrice: null }, { numNights: null },
    { numGuests: null }, { isPaid: null }, { hasBreakfast: null }, { status: "checked-out" },
  ];
  it.each(incomplete)("does not submit incomplete/unconfirmed-ineligible data: %j", async (change) => {
    vi.mocked(getBooking).mockResolvedValue(bookingDetail(change));
    renderCheckin();
    expect((await screen.findByRole("alert")).textContent).toContain("does not allow check-in");
    expect(screen.queryByRole("button", { name: "Check in booking #42" })).toBeNull();
    expect(mock.checkin).not.toHaveBeenCalled();
  });
  it("does not assume free breakfast when pricing is unavailable", async () => {
    mock.settings.mockReturnValue({ data: undefined, isLoading: false, error: new Error("offline") });
    renderCheckin();
    await screen.findByRole("alert");
    expect(mock.checkin).not.toHaveBeenCalled();
  });
  it("preserves the no-breakfast mutation payload", async () => {
    renderCheckin();
    await screen.findByRole("heading", { name: "Check in booking #42" });
    fireEvent.click(screen.getByRole("checkbox", { name: /I confirm/ }));
    fireEvent.click(screen.getByRole("button", { name: "Check in booking #42" }));
    expect(mock.checkin).toHaveBeenCalledWith({ bookingId: 42, breakfast: {} });
  });
  it("preserves breakfast calculation and mutation payload without a live write", async () => {
    renderCheckin();
    await screen.findByRole("heading", { name: "Check in booking #42" });
    fireEvent.click(screen.getByRole("checkbox", { name: /Want to add breakfast/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /I confirm/ }));
    fireEvent.click(screen.getByRole("button", { name: "Check in booking #42" }));
    expect(mock.checkin).toHaveBeenCalledWith({
      bookingId: 42,
      breakfast: { hasBreakfast: true, extrasPrice: 40, totalPrice: 240 },
    });
  });
});
