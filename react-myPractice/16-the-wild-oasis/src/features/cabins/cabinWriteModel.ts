import type { Cabin } from "./cabinTypes";

export type CabinImage =
  | { kind: "existing"; url: string }
  | { kind: "upload"; file: File };
export type CabinWriteInput = {
  name: string;
  maxCapacity: number;
  regularPrice: number;
  discount: number;
  description: string;
  image: CabinImage;
};
export type CabinFormValues = Omit<CabinWriteInput, "image"> & { image: FileList };

export function validateCabinFields(input: Omit<CabinWriteInput, "image">): void {
  if (typeof input.name !== "string" || !input.name.trim() ||
      typeof input.description !== "string" || !input.description.trim())
    throw new Error("Cabin name and description are required");
  for (const [field, minimum] of [
    ["maxCapacity", 1], ["regularPrice", 0], ["discount", 0],
  ] as const) {
    const value = input[field];
    if (!Number.isInteger(value) || value < minimum || value > 32767)
      throw new Error(`${field} must be an integer between ${minimum} and 32767`);
  }
  if (input.discount > input.regularPrice)
    throw new Error("Discount cannot exceed regular price");
}

export function formToCabinInput(values: CabinFormValues, existingImage: string | null): CabinWriteInput {
  const file = values.image?.[0];
  let image: CabinImage;
  if (file) image = { kind: "upload", file };
  else if (existingImage) image = { kind: "existing", url: existingImage };
  else throw new Error("A cabin photo is required");
  const input: CabinWriteInput = {
    name: values.name.trim(), description: values.description.trim(),
    maxCapacity: values.maxCapacity, regularPrice: values.regularPrice,
    discount: values.discount,
    image,
  };
  validateCabinFields(input);
  return input;
}

export function duplicateCabinInput(cabin: Cabin): CabinWriteInput | null {
  const { name, description, maxCapacity, regularPrice, discount, image } = cabin;
  if (name === null || description === null || maxCapacity === null ||
      regularPrice === null || discount === null || !image) return null;
  const input: CabinWriteInput = {
    name: `Copy of ${name}`, description, maxCapacity, regularPrice, discount,
    image: { kind: "existing", url: image },
  };
  try { validateCabinFields(input); return input; }
  catch { return null; }
}
