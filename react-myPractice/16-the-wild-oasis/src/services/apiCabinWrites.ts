import supabase, { supabaseUrl } from "./supabase";
import { isCabin } from "./cabinSchema";
import { validateCabinFields } from "../features/cabins/cabinWriteModel";
import type { CabinWriteInput } from "../features/cabins/cabinWriteModel";
import type { Cabin } from "../features/cabins/cabinTypes";

export class CabinWriteError extends Error {
  constructor(message: string, public readonly uploadedPath?: string) {
    super(message);
    this.name = "CabinWriteError";
  }
}
function validId(id: number): void {
  if (!Number.isSafeInteger(id) || id <= 0) throw new Error("Invalid cabin ID");
}

async function saveCabin(input: CabinWriteInput, id?: number): Promise<Cabin> {
  if (id !== undefined) validId(id);
  validateCabinFields(input);
  let image: string;
  let uploadedPath: string | undefined;
  const prefix = `${supabaseUrl}/storage/v1/object/public/cabin-images/`;
  if (input.image?.kind === "existing") {
    if (typeof input.image.url !== "string" ||
        !input.image.url.startsWith(prefix) || input.image.url.length <= prefix.length)
      throw new Error("Choose an image from this cabin image bucket");
    image = input.image.url;
  } else if (input.image?.kind === "upload" && input.image.file instanceof File) {
    const file = input.image.file;
    if (!file.size || !file.type.startsWith("image/"))
      throw new Error("Choose a non-empty image file");
    const path = `${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    // Upload first: failures here never touch a database row.
    const { error } = await supabase.storage.from("cabin-images").upload(path, file);
    if (error) throw new Error("Cabin image could not be uploaded");
    uploadedPath = path;
    image = `${prefix}${path}`;
  } else {
    throw new Error("A cabin photo is required");
  }
  const row = {
    name: input.name.trim(), description: input.description.trim(),
    maxCapacity: input.maxCapacity, regularPrice: input.regularPrice,
    discount: input.discount, image,
  };
  try {
    const query = id === undefined
      ? supabase.from("cabins").insert([row])
      : supabase.from("cabins").update(row).eq("id", id);
    const { data, error } = await query.select().single();
    if (error || !isCabin(data)) throw new Error("Save result could not be confirmed");
    return data;
  } catch {
    // A response failure does not prove that the DB write failed.
    // Never delete a row or image that a committed write may reference.
    throw new CabinWriteError(
      "The save could not be confirmed. Refresh the cabin list before retrying.",
      uploadedPath,
    );
  }
}
export function createCabin(input: CabinWriteInput): Promise<Cabin> {
  return saveCabin(input);
}
export function editCabin({ newCabinData, id }: { newCabinData: CabinWriteInput; id: number }): Promise<Cabin> {
  return saveCabin(newCabinData, id);
}
export function createEditCabin(input: CabinWriteInput, id?: number): Promise<Cabin> {
  return saveCabin(input, id);
}
export async function deleteCabin(id: number): Promise<void> {
  validId(id);
  const { data, error } = await supabase.from("cabins").delete().eq("id", id).select("id");
  if (error || !Array.isArray(data) || data.length !== 1 || data[0]?.id !== id)
    throw new Error("Cabin deletion could not be confirmed. Refresh before retrying.");
  // Images may be shared by duplicates, so deletion never removes Storage objects.
}
