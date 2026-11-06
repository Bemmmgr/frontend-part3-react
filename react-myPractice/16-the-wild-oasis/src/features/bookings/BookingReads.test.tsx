import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import BookingTable from "./BookingTable";
import BookingTableOperations from "./BookingTableOperations";
import BookingDetail from "./BookingDetail";
import { getBooking, getBookings } from "../../services/apiBookingReads";
import { BookingReadError } from "../../services/bookingReadError";
import { bookingDetail, bookingListItem } from "../../test/bookingFixtures";
import { testQueryClient } from "../../test/queryClient";
import type { BookingListResult } from "./bookingTypes";

vi.mock("../../services/apiBookingReads", () => ({ getBooking: vi.fn(), getBookings: vi.fn() }));
const actions = vi.hoisted(() => ({ checkout: vi.fn(), remove: vi.fn() }));
vi.mock("../check-in-out/useCheckout", () => ({
  useCheckout: () => ({ checkout: actions.checkout, isCheckingOut: false }),
}));
vi.mock("./useDeleteBooking", () => ({
  useDeleteBooking: () => ({ deleteBooking: actions.remove, isDeleting: false }),
}));
let client = testQueryClient();
beforeEach(() => {
  client = testQueryClient();
  vi.mocked(getBookings).mockReset().mockResolvedValue({ data: [bookingListItem()], count: 1 });
  vi.mocked(getBooking).mockReset().mockResolvedValue(bookingDetail());
});
afterEach(() => client.clear());

function LocationProbe() {
  const location = useLocation();
  return <output aria-label="location">{location.pathname}{location.search}</output>;
}
function renderPage(path = "/bookings") {
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <LocationProbe />
        <Routes>
          <Route path="/bookings" element={<><BookingTableOperations /><BookingTable /></>} />
          <Route path="/bookings/:bookingId" element={<BookingDetail />} />
          <Route path="/checkin/:bookingId" element={<p>Check-in destination</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
function openRowMenu() {
  fireEvent.click(within(screen.getAllByRole("row")[1]).getByRole("button"));
}

describe("booking list integration", () => {
  it("shows loading, then normalizes malformed URL values before requesting", async () => {
    let finish: (value: BookingListResult) => void = () => { throw new Error("Not initialized"); };
    vi.mocked(getBookings).mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    renderPage("/bookings?status=oops&sortBy=id-asc&page=NaN&keep=yes");
    expect(screen.getByRole("status", { name: "Loading bookings" })).toBeTruthy();
    expect(getBookings).toHaveBeenCalledWith({
      filter: null, sortBy: { field: "startDate", direction: "desc" }, page: 1,
    });
    await act(async () => finish({ data: [bookingListItem()], count: 1 }));
    await screen.findByText("Test Guest");
    expect(screen.getByLabelText("location").textContent).toContain("page=1");
    expect(screen.getByLabelText("location").textContent).toContain("keep=yes");
    expect(getBookings).toHaveBeenCalledTimes(1);
  });

  it("handles nullable relations, unknown status and invalid dates without crashing", async () => {
    vi.mocked(getBookings).mockResolvedValue({
      data: [bookingListItem({ guests: null, cabins: null, status: null,
        startDate: null, endDate: "invalid", totalPrice: null, numNights: null })], count: 1,
    });
    renderPage();
    await screen.findByText("Guest unavailable");
    expect(screen.getByText("Cabin unavailable")).toBeTruthy();
    expect(screen.getByText("Unknown status")).toBeTruthy();
    expect(screen.getByText("Unavailable")).toBeTruthy();
    openRowMenu();
    expect(screen.queryByRole("button", { name: "Check in" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Check out" })).toBeNull();
  });

  it("paginates, prefetches only adjacent valid pages, and resets page on filter changes", async () => {
    vi.mocked(getBookings).mockImplementation(async ({ page }) => ({
      data: [bookingListItem({ id: page, guests: { fullName: `Page ${page}`, email: null } })], count: 16,
    }));
    renderPage("/bookings?page=2&keep=yes");
    await screen.findByText("Page 2");
    await waitFor(() => expect(getBookings).toHaveBeenCalledTimes(3));
    expect(vi.mocked(getBookings).mock.calls.map(([query]) => query.page).sort()).toEqual([1, 2, 3]);
    expect(client.getQueryData(["bookings", null, { field: "startDate", direction: "desc" }, 1])).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await screen.findByText("Page 3");
    expect(screen.getByLabelText("location").textContent).toContain("page=3");
    fireEvent.click(screen.getByRole("button", { name: "Checked in" }));
    await screen.findByText("Page 1");
    expect(screen.getByLabelText("location").textContent).toContain("keep=yes");
    expect(getBookings).toHaveBeenCalledWith({
      filter: { field: "status", value: "checked-in" },
      sortBy: { field: "startDate", direction: "desc" }, page: 1,
    });
  });

  it("recovers an out-of-range page and recovers again after total count shrinks", async () => {
    let count = 11;
    vi.mocked(getBookings).mockImplementation(async ({ page }) => ({
      data: page > Math.ceil(count / 5) ? [] : [bookingListItem({
        id: page, guests: { fullName: `Page ${page}`, email: null },
      })], count,
    }));
    renderPage("/bookings?page=99");
    await screen.findByText("Page 3");
    expect(screen.getByLabelText("location").textContent).toContain("page=3");
    count = 6;
    await act(async () => { await client.invalidateQueries({ queryKey: ["bookings"] }); });
    await screen.findByText("Page 2");
    expect(screen.getByLabelText("location").textContent).toContain("page=2");
    await waitFor(() => expect(screen.getByRole("button", { name: "Next" }).hasAttribute("disabled")).toBe(true));
  });

  it("shows empty results without prefetching", async () => {
    vi.mocked(getBookings).mockResolvedValue({ data: [], count: 0 });
    renderPage();
    await screen.findByText("No bookings could be found.");
    expect(getBookings).toHaveBeenCalledTimes(1);
  });

  it("can retry a failed query and does not prefetch while it is failing", async () => {
    vi.mocked(getBookings).mockRejectedValueOnce(new Error("offline"));
    renderPage();
    await screen.findByRole("alert");
    expect(getBookings).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("No bookings could be found.")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await screen.findByText("Test Guest");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("warns on failed background refresh and hides mutations on stale rows", async () => {
    renderPage();
    await screen.findByText("Test Guest");
    openRowMenu();
    fireEvent.click(screen.getByRole("button", { name: "Delete booking" }));
    expect(screen.getByRole("button", { name: "Delete" })).toBeTruthy();
    vi.mocked(getBookings).mockRejectedValue(new Error("offline"));
    await act(async () => { await client.invalidateQueries({ queryKey: ["bookings"] }); });
    expect((await screen.findByRole("alert")).textContent).toContain("previously loaded");
    expect(screen.getByText("Test Guest")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
    openRowMenu();
    expect(screen.getByRole("button", { name: "See Details" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Check in" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Delete booking" })).toBeNull();
  });

  it("navigates from list to detail using the existing detail query key", async () => {
    renderPage();
    await screen.findByText("Test Guest");
    openRowMenu();
    fireEvent.click(screen.getByRole("button", { name: "See Details" }));
    await screen.findByRole("heading", { name: "Booking #42" });
    expect(getBooking).toHaveBeenCalledWith("42");
    expect(client.getQueryData(["booking", "42"])).toEqual(bookingDetail());
    expect(screen.getByRole("img", { name: "Flag of Netherlands" })).toBeTruthy();
  });

  it("keeps checkout and delete action arguments unchanged", async () => {
    vi.mocked(getBookings).mockResolvedValue({
      data: [bookingListItem({ status: "checked-in" })], count: 1,
    });
    renderPage();
    await screen.findByText("Test Guest");
    openRowMenu();
    fireEvent.click(screen.getByRole("button", { name: "Check out" }));
    expect(actions.checkout).toHaveBeenCalledWith(42);
    openRowMenu();
    fireEvent.click(screen.getByRole("button", { name: "Delete booking" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(actions.remove).toHaveBeenCalledWith(42);
  });
});

describe("booking detail integration", () => {
  it("renders nullable flags/relations and an unknown status without coercing them", async () => {
    vi.mocked(getBooking).mockResolvedValue(bookingDetail({
      status: "custom-state", hasBreakfast: null, isPaid: null,
      guests: null, cabins: null, startDate: null, endDate: "bad", totalPrice: null,
    }));
    renderPage("/bookings/42");
    await screen.findByRole("heading", { name: "Booking #42" });
    expect(screen.getByText("custom state")).toBeTruthy();
    expect(screen.getByText("Payment status unknown")).toBeTruthy();
    expect(screen.getByText(/^Guest unavailable/)).toBeTruthy();
    expect(screen.queryByText("$0.00")).toBeNull();
  });

  it.each([
    ["invalid-id", "Invalid booking ID"],
    ["not-found", "Booking not found or not accessible"],
  ] as const)("shows %s without a misleading generic empty state", async (code, message) => {
    vi.mocked(getBooking).mockRejectedValue(new BookingReadError(code, message));
    renderPage("/bookings/42");
    expect((await screen.findByRole("alert")).textContent).toContain(message);
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
  });

  it("can retry a transient detail failure and keeps check-in navigation", async () => {
    vi.mocked(getBooking).mockRejectedValueOnce(new Error("offline"));
    renderPage("/bookings/42");
    await screen.findByRole("alert");
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await screen.findByRole("heading", { name: "Booking #42" });
    fireEvent.click(screen.getByRole("button", { name: "Check in" }));
    await screen.findByText("Check-in destination");
    expect(screen.getByLabelText("location").textContent).toBe("/checkin/42");
  });

  it("removes stale detail actions when an active detail query cannot refresh", async () => {
    renderPage("/bookings/42");
    await screen.findByRole("heading", { name: "Booking #42" });
    vi.mocked(getBooking).mockRejectedValue(new Error("offline"));
    await act(async () => { await client.invalidateQueries({ queryKey: ["booking"] }); });
    await screen.findByRole("alert");
    expect(screen.queryByRole("button", { name: "Delete booking" })).toBeNull();
  });
});
