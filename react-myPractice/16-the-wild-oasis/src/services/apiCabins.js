// Compatibility entry point for JS callers. Writes use explicit command inputs.
export { getCabins } from "./apiCabinReads";
export { createCabin, editCabin, createEditCabin, deleteCabin } from "./apiCabinWrites";
