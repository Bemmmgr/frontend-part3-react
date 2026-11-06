import { beforeEach, describe, expect, it, vi } from "vitest";
import { createCabin, editCabin, deleteCabin, CabinWriteError } from "./apiCabinWrites";
import { cabin } from "../test/cabinFixtures";
import type { CabinWriteInput } from "../features/cabins/cabinWriteModel";

const db = vi.hoisted(() => ({
  from: vi.fn(), storageFrom: vi.fn(), upload: vi.fn(), remove: vi.fn(),
}));
vi.mock("./supabase", () => ({
  default: { from: db.from, storage: { from: db.storageFrom } },
  supabaseUrl: "https://example.test",
}));
const url = "https://example.test/storage/v1/object/public/cabin-images/existing.png";
const input: CabinWriteInput = {
  name: "001", description: "Quiet cabin", maxCapacity: 2, regularPrice: 100,
  discount: 0, image: { kind: "existing", url },
};
function uploadInput(): CabinWriteInput {
  return { ...input, image: { kind: "upload", file: new File(["image"], "new.png", { type: "image/png" }) } };
}
function query(result: unknown) {
  const promise = Promise.resolve(result);
  const q = {
    insert: vi.fn(), update: vi.fn(), delete: vi.fn(), eq: vi.fn(), select: vi.fn(),
    single: vi.fn().mockResolvedValue(result), then: promise.then.bind(promise),
  };
  for (const method of [q.insert, q.update, q.delete, q.eq, q.select]) method.mockReturnValue(q);
  return q;
}
beforeEach(() => {
  db.from.mockReset();
  db.upload.mockReset().mockResolvedValue({ error: null });
  db.storageFrom.mockReset().mockReturnValue({ upload: db.upload, remove: db.remove });
  vi.stubGlobal("crypto", { randomUUID: () => "test-unique-id" });
});

describe("Cabins writes and failure boundaries", () => {
  it("creates with a reusable image without uploading it again", async () => {
    const q = query({ data: cabin({ image: url }), error: null });
    db.from.mockReturnValue(q);
    await createCabin(input);
    expect(q.insert).toHaveBeenCalledWith([{
      name: "001", description: "Quiet cabin", maxCapacity: 2,
      regularPrice: 100, discount: 0, image: url,
    }]);
    expect(db.upload).not.toHaveBeenCalled();
  });
  it("edits only the requested row and keeps its image when no new file is chosen", async () => {
    const q = query({ data: cabin({ image: url }), error: null });
    db.from.mockReturnValue(q);
    await editCabin({ newCabinData: input, id: 1 });
    expect(q.eq).toHaveBeenCalledWith("id", 1);
    expect(q.update).toHaveBeenCalledOnce();
    expect(q.insert).not.toHaveBeenCalled();
    expect(db.upload).not.toHaveBeenCalled();
  });
  it("waits for successful upload before changing the database", async () => {
    const q = query({ data: cabin(), error: null });
    db.from.mockReturnValue(q);
    db.upload.mockImplementation(async () => {
      expect(db.from).not.toHaveBeenCalled();
      return { error: null };
    });
    await editCabin({ newCabinData: uploadInput(), id: 1 });
    expect(q.update).toHaveBeenCalledWith(expect.objectContaining({
      image: "https://example.test/storage/v1/object/public/cabin-images/test-unique-id-new.png",
    }));
  });
  it.each(["create", "edit"])("does not touch any row when %s image upload fails", async (mode) => {
    db.upload.mockResolvedValue({ error: { message: "upload failed" } });
    const action = mode === "create" ? createCabin(uploadInput())
      : editCabin({ newCabinData: uploadInput(), id: 1 });
    await expect(action).rejects.toThrow("could not be uploaded");
    expect(db.from).not.toHaveBeenCalled();
    expect(db.remove).not.toHaveBeenCalled();
  });
  it.each(["error", "malformed", "network"])("never compensates with delete after an uncertain %s save", async (kind) => {
    const q = query(kind === "error"
      ? { data: null, error: { message: "denied" } }
      : { data: {}, error: null });
    if (kind === "network") q.single.mockRejectedValue(new Error("connection lost"));
    db.from.mockReturnValue(q);
    const promise = editCabin({ newCabinData: uploadInput(), id: 1 });
    await expect(promise).rejects.toBeInstanceOf(CabinWriteError);
    await expect(promise).rejects.toMatchObject({ uploadedPath: "test-unique-id-new.png" });
    expect(q.delete).not.toHaveBeenCalled();
    expect(db.remove).not.toHaveBeenCalled();
  });
  it.each([
    { maxCapacity: NaN }, { regularPrice: 1.5 }, { discount: 101 }, { name: " " },
    { maxCapacity: 40000 },
  ])("rejects invalid command fields before I/O: %j", async (change) => {
    await expect(createCabin({ ...input, ...change })).rejects.toThrow();
    expect(db.from).not.toHaveBeenCalled();
    expect(db.upload).not.toHaveBeenCalled();
  });
  it("rejects external URLs and empty image files before writing", async () => {
    await expect(createCabin({ ...input, image: { kind: "existing", url: "https://other.test/photo" } })).rejects.toThrow();
    await expect(createCabin({ ...input, image: { kind: "upload", file: new File([], "empty.png", { type: "image/png" }) } })).rejects.toThrow();
    expect(db.from).not.toHaveBeenCalled();
  });
  it("rejects invalid edit/delete IDs before I/O", async () => {
    await expect(editCabin({ newCabinData: input, id: 0 })).rejects.toThrow("Invalid cabin ID");
    await expect(deleteCabin(-1)).rejects.toThrow("Invalid cabin ID");
    expect(db.from).not.toHaveBeenCalled();
  });
  it("confirms deletion by returned ID, without deleting a possibly shared image", async () => {
    const q = query({ data: [{ id: 1 }], error: null });
    db.from.mockReturnValue(q);
    await deleteCabin(1);
    expect(q.select).toHaveBeenCalledWith("id");
    expect(q.eq).toHaveBeenCalledWith("id", 1);
    expect(db.storageFrom).not.toHaveBeenCalled();
  });
  it("does not report a zero-row/RLS-hidden deletion as successful", async () => {
    db.from.mockReturnValue(query({ data: [], error: null }));
    await expect(deleteCabin(1)).rejects.toThrow("could not be confirmed");
  });
});
