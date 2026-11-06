import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CreateCabinForm from "./CreateCabinForm";
import CabinRow from "./CabinRow";
import Menus from "../../ui/Menus";
import Table from "../../ui/Table";
import { createCabin, editCabin, deleteCabin } from "../../services/apiCabinWrites";
import { cabin } from "../../test/cabinFixtures";
import { testQueryClient } from "../../test/queryClient";
import type { Cabin } from "./cabinTypes";
import type { ReactNode } from "react";

vi.mock("../../services/apiCabinWrites", () => ({
  createCabin: vi.fn(), editCabin: vi.fn(), deleteCabin: vi.fn(),
}));
let client = testQueryClient();
const url = "https://example.test/storage/v1/object/public/cabin-images/existing.png";
const record = cabin({ image: url });
beforeEach(() => {
  client = testQueryClient();
  vi.mocked(createCabin).mockReset().mockResolvedValue(record);
  vi.mocked(editCabin).mockReset().mockResolvedValue(record);
  vi.mocked(deleteCabin).mockReset().mockResolvedValue();
});
afterEach(() => client.clear());
function show(element: ReactNode) {
  return render(<QueryClientProvider client={client}>{element}</QueryClientProvider>);
}
function fillForm() {
  fireEvent.change(screen.getByLabelText("Cabin name"), { target: { value: " New cabin " } });
  fireEvent.change(screen.getByLabelText("Maximum capacity"), { target: { value: "4" } });
  fireEvent.change(screen.getByLabelText("Regular price"), { target: { value: "200" } });
  fireEvent.change(screen.getByLabelText("Discount"), { target: { value: "10" } });
  fireEvent.change(screen.getByLabelText("Description for website"), { target: { value: " Quiet " } });
}

describe("typed Cabin form → mutation hooks", () => {
  it("creates using numeric fields, a file command and invalidates the existing cache key", async () => {
    const close = vi.fn();
    const invalidate = vi.spyOn(client, "invalidateQueries");
    show(<CreateCabinForm onCloseModal={close} />);
    fillForm();
    const file = new File(["image"], "photo.png", { type: "image/png" });
    fireEvent.change(screen.getByLabelText("Cabin photo"), { target: { files: [file] } });
    fireEvent.click(screen.getByRole("button", { name: "Add cabin" }));
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    expect(createCabin).toHaveBeenCalledWith({
      name: "New cabin", description: "Quiet", maxCapacity: 4, regularPrice: 200, discount: 10,
      image: { kind: "upload", file },
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["cabins"] });
  });
  it("edits with the existing image when no file is chosen", async () => {
    show(<CreateCabinForm cabinToEdit={record} />);
    fireEvent.click(screen.getByRole("button", { name: "Edit cabin" }));
    await waitFor(() => expect(editCabin).toHaveBeenCalledOnce());
    expect(editCabin).toHaveBeenCalledWith({
      id: 1, newCabinData: {
        name: "001", description: "A quiet cabin", maxCapacity: 2,
        regularPrice: 100, discount: 0, image: { kind: "existing", url },
      },
    });
  });
  it("requires a replacement image when editing a row whose image is null", async () => {
    show(<CreateCabinForm cabinToEdit={cabin({ image: null })} />);
    fireEvent.click(screen.getByRole("button", { name: "Edit cabin" }));
    await screen.findByText("A cabin photo is required");
    expect(editCabin).not.toHaveBeenCalled();
  });
  it("rejects blank and out-of-range number inputs instead of coercing them to zero", async () => {
    show(<CreateCabinForm cabinToEdit={record} />);
    fireEvent.change(screen.getByLabelText("Maximum capacity"), { target: { value: "" } });
    fireEvent.change(screen.getByLabelText("Discount"), { target: { value: "999" } });
    fireEvent.click(screen.getByRole("button", { name: "Edit cabin" }));
    await screen.findByText("Discount should be less than regular price");
    expect(editCabin).not.toHaveBeenCalled();
  });
  it("disables inputs during a pending mutation and closes only on success", async () => {
    let finish: (value: Cabin) => void = () => { throw new Error("Uninitialized"); };
    vi.mocked(editCabin).mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    const close = vi.fn();
    show(<CreateCabinForm cabinToEdit={record} onCloseModal={close} />);
    fireEvent.click(screen.getByRole("button", { name: "Edit cabin" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Edit cabin" }).hasAttribute("disabled")).toBe(true));
    fireEvent.click(screen.getByRole("button", { name: "Edit cabin" }));
    expect(editCabin).toHaveBeenCalledOnce();
    expect(close).not.toHaveBeenCalled();
    await act(async () => finish(record));
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
  });
  it("keeps form values and invalidates cache after a failed save", async () => {
    vi.mocked(editCabin).mockRejectedValue(new Error("Save could not be confirmed"));
    const close = vi.fn();
    const invalidate = vi.spyOn(client, "invalidateQueries");
    show(<CreateCabinForm cabinToEdit={record} onCloseModal={close} />);
    fireEvent.change(screen.getByLabelText("Cabin name"), { target: { value: "Keep this edit" } });
    fireEvent.click(screen.getByRole("button", { name: "Edit cabin" }));
    await screen.findByText("Save could not be confirmed");
    expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Cabin name" }).value).toBe("Keep this edit");
    expect(close).not.toHaveBeenCalled();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["cabins"] });
  });
});

describe("Cabins actions and shared menu compatibility", () => {
  function showRow(row: Cabin) {
    show(<Menus><Table columns="1fr"><CabinRow cabin={row} /></Table></Menus>);
    fireEvent.click(within(screen.getByRole("row")).getByRole("button"));
  }
  it("duplicates via an explicit image-reference command", async () => {
    showRow(record);
    fireEvent.click(screen.getByRole("button", { name: "Duplicate" }));
    await waitFor(() => expect(createCabin).toHaveBeenCalledOnce());
    expect(createCabin).toHaveBeenCalledWith(expect.objectContaining({
      name: "Copy of 001", image: { kind: "existing", url },
    }));
  });
  it("disables duplication of incomplete read data and forwards disabled to the actual button", () => {
    showRow(cabin({ regularPrice: null }));
    const duplicate = screen.getByRole("button", { name: "Duplicate" });
    expect(duplicate.hasAttribute("disabled")).toBe(true);
    fireEvent.click(duplicate);
    expect(createCabin).not.toHaveBeenCalled();
  });
  it("preserves delete IDs and cache invalidation through the JS confirmation shell", async () => {
    const invalidate = vi.spyOn(client, "invalidateQueries");
    showRow(record);
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(deleteCabin).toHaveBeenCalledWith(1));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["cabins"] });
  });
});
