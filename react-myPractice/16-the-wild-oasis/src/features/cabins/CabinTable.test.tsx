import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CabinTable from "./CabinTable";
import CabinTableOperations from "./CabinTableOperations";
import { cabin } from "../../test/cabinFixtures";
import { getCabins } from "../../services/apiCabinReads";
import { getCabins as legacyGetCabins } from "../../services/apiCabins";
import type { Cabin } from "./cabinTypes";

const db = vi.hoisted(() => ({ from: vi.fn(), select: vi.fn() }));
vi.mock("../../services/supabase", () => ({
  default: { from: db.from },
  supabaseUrl: "https://example.test",
}));

let client: QueryClient;
beforeEach(() => {
  db.from.mockReset().mockReturnValue({ select: db.select });
  db.select.mockReset();
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, cacheTime: Infinity } },
    logger: { log: console.log, warn: console.warn, error: () => {} },
  });
});
afterEach(() => client.clear());

function renderTable(path = "/cabins") {
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <CabinTableOperations />
        <CabinTable />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function displayedNames() {
  return screen.getAllByRole("row").slice(1).map((row) => row.children[1].textContent);
}

describe("Cabins API → query cache → table", () => {
  it("shows loading, then rows; sorts/filters without re-querying or mutating cache", async () => {
    let resolveResponse: (result: { data: Cabin[]; error: null }) => void = () => {
      throw new Error("Response resolver not initialized");
    };
    db.select.mockReturnValue(new Promise((resolve) => { resolveResponse = resolve; }));
    renderTable();
    expect(screen.getByRole("status", { name: "Loading cabins" })).toBeTruthy();
    const data = [cabin({ id: 2, name: "Beta", discount: 20 }), cabin({ id: 1, name: "Alpha" })];
    await act(async () => resolveResponse({ data, error: null }));
    await screen.findByText("Alpha");
    expect(displayedNames()).toEqual(["Alpha", "Beta"]);
    expect(db.from).toHaveBeenCalledWith("cabins");
    expect(db.select).toHaveBeenCalledWith("*");
    expect(legacyGetCabins).toBe(getCabins);
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "name-desc" } });
    expect(displayedNames()).toEqual(["Beta", "Alpha"]);
    fireEvent.click(screen.getByRole("button", { name: "With discount" }));
    expect(displayedNames()).toEqual(["Beta"]);
    expect(client.getQueryData<Cabin[]>(["cabins"])?.map((row) => row.id)).toEqual([2, 1]);
    expect(db.select).toHaveBeenCalledTimes(1);
  });

  it("handles invalid URL parameters and missing display fields", async () => {
    db.select.mockResolvedValue({
      data: [cabin({ name: null, maxCapacity: null, regularPrice: null, discount: null, image: null })],
      error: null,
    });
    renderTable("/cabins?discount=bad&sortBy=not-a-column");
    await screen.findByText("Unnamed cabin");
    expect(screen.getByText("No image")).toBeTruthy();
    expect(screen.getByText("Capacity unavailable")).toBeTruthy();
    expect(screen.getByText("Unavailable")).toBeTruthy();
    expect(screen.getByText("Unknown")).toBeTruthy();
    expect(screen.queryByText("$0.00")).toBeNull();
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("distinguishes an empty database result from no filter matches", async () => {
    db.select.mockResolvedValueOnce({ data: [], error: null });
    renderTable("/cabins?discount=with-discount");
    await screen.findByText("No cabins could be found.");
    db.select.mockResolvedValueOnce({ data: [cabin()], error: null });
    await act(async () => { await client.invalidateQueries({ queryKey: ["cabins"] }); });
    await screen.findByText("No data to show at the moment");
    expect(screen.queryByText("No cabins could be found.")).toBeNull();
  });

  it.each(["database", "network", "schema"])("recovers from a %s error using Retry", async (kind) => {
    if (kind === "network") db.select.mockRejectedValueOnce(new Error("offline"));
    else db.select.mockResolvedValueOnce(
      kind === "database"
        ? { data: null, error: { message: "permission denied" } }
        : { data: [{ id: 1 }], error: null },
    );
    db.select.mockResolvedValueOnce({ data: [cabin({ name: "Recovered" })], error: null });
    renderTable();
    expect((await screen.findByRole("alert")).textContent).toContain("could not be loaded");
    expect(screen.queryByText("No cabins could be found.")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await screen.findByText("Recovered");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(db.select).toHaveBeenCalledTimes(2);
  });

  it("preserves cached data and warns when an invalidation refetch fails", async () => {
    db.select.mockResolvedValueOnce({ data: [cabin({ name: "Cached" })], error: null });
    renderTable();
    await screen.findByText("Cached");
    db.select.mockRejectedValueOnce(new Error("offline"));
    await act(async () => { await client.invalidateQueries({ queryKey: ["cabins"] }); });
    expect((await screen.findByRole("alert")).textContent).toContain("previously loaded");
    expect(screen.getByText("Cached")).toBeTruthy();
    db.select.mockResolvedValueOnce({ data: [cabin({ name: "Fresh" })], error: null });
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await screen.findByText("Fresh");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("retains the JS action menu and edit form without performing a write", async () => {
    db.select.mockResolvedValue({ data: [cabin({ name: "Editable" })], error: null });
    renderTable();
    await screen.findByText("Editable");
    const row = screen.getAllByRole("row")[1];
    fireEvent.click(within(row).getByRole("button"));
    expect(screen.getByRole("button", { name: "Duplicate" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Delete" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Cabin name" }).value).toBe("Editable");
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("textbox", { name: "Cabin name" })).toBeNull());
    expect(db.from).toHaveBeenCalledTimes(1);
  });
});
