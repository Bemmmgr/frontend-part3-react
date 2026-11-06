// Manually mapped from docs/typescript-migration/schema.snapshot.json.
// This is a read model, not a generated Supabase Database or a form input type.
export type Cabin = {
  id: number;
  created_at: string;
  name: string | null;
  maxCapacity: number | null;
  regularPrice: number | null;
  discount: number | null;
  description: string | null;
  image: string | null;
};
