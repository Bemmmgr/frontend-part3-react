import { act, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DashboardLayout from "./DashboardLayout";
import { getCabins } from "../../services/apiCabinReads";
import { cabin } from "../../test/cabinFixtures";

vi.mock("../../services/apiCabinReads", () => ({ getCabins: vi.fn() }));
vi.mock("./useRecentBookings", () => ({
  useRecentBookings: () => ({ isLoading: false, bookings: [{ totalPrice: 100 }] }),
}));
vi.mock("./useRecentStays", () => ({
  useRecentStays: () => ({ isLoading: false, confirmedStays: [{ numNights: 7 }], numDays: 7 }),
}));
vi.mock("./SalesChart", () => ({ default: () => null }));
vi.mock("./DurationChart", () => ({ default: () => null }));
vi.mock("../check-in-out/TodayActivity", () => ({ default: () => null }));

let client: QueryClient;
beforeEach(() => {
  vi.mocked(getCabins).mockReset();
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, cacheTime: Infinity } },
    logger: { log: console.log, warn: console.warn, error: () => {} },
  });
});
afterEach(() => client.clear());

function renderDashboard() {
  return render(
    <QueryClientProvider client={client}>
      <DashboardLayout />
    </QueryClientProvider>,
  );
}

describe("existing JS Dashboard consumer", () => {
  it("uses the typed hook and original cache key to calculate occupancy", async () => {
    vi.mocked(getCabins).mockResolvedValue([cabin(), cabin({ id: 2 })]);
    renderDashboard();
    await screen.findByText("Occupancy rate");
    expect(screen.getByText("50")).toBeTruthy();
    expect(client.getQueryData(["cabins"])).toHaveLength(2);
  });

  it("shows unavailable occupancy for zero cabins instead of NaN or Infinity", async () => {
    vi.mocked(getCabins).mockResolvedValue([]);
    renderDashboard();
    await screen.findByText("Occupancy rate");
    expect(screen.getByText("—")).toBeTruthy();
    expect(screen.queryByText(/NaN|Infinity/)).toBeNull();
  });

  it("handles cabin query failure and can retry without crashing on cabins.length", async () => {
    vi.mocked(getCabins).mockRejectedValueOnce(new Error("offline"));
    vi.mocked(getCabins).mockResolvedValueOnce([cabin()]);
    renderDashboard();
    await screen.findByRole("alert");
    expect(screen.queryByText("Occupancy rate")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await screen.findByText("Occupancy rate");
    expect(screen.getByText("100")).toBeTruthy();
  });

  it("does not silently show stale occupancy after a cabin refetch fails", async () => {
    vi.mocked(getCabins).mockResolvedValueOnce([cabin()]);
    renderDashboard();
    await screen.findByText("Occupancy rate");
    vi.mocked(getCabins).mockRejectedValueOnce(new Error("offline"));
    await act(async () => { await client.invalidateQueries({ queryKey: ["cabins"] }); });
    await screen.findByRole("alert");
    expect(screen.queryByText("Occupancy rate")).toBeNull();
  });
});
