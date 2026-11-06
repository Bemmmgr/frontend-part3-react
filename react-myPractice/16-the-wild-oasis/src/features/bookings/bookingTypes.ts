import type { Cabin } from "../cabins/cabinTypes";

// Read models manually mapped from the verified schema, not generated DB types.
export type BookingRowData = {
  id: number;
  created_at: string;
  startDate: string | null;
  endDate: string | null;
  numNights: number | null;
  numGuests: number | null;
  cabinPrice: number | null;
  extrasPrice: number | null;
  totalPrice: number | null;
  status: string | null;
  hasBreakfast: boolean | null;
  isPaid: boolean | null;
  observations: string | null;
  cabinId: number | null;
  guestId: number | null;
};

export type Guest = {
  id: number;
  created_at: string;
  fullName: string | null;
  email: string | null;
  nationalID: string | null;
  nationality: string | null;
  countryFlag: string | null;
};

export type BookingListItem = Pick<
  BookingRowData,
  "id" | "created_at" | "startDate" | "endDate" | "numNights" |
  "numGuests" | "status" | "totalPrice"
> & {
  cabins: Pick<Cabin, "name"> | null;
  guests: Pick<Guest, "fullName" | "email"> | null;
};

export type BookingDetailData = BookingRowData & {
  cabins: Cabin | null;
  guests: Guest | null;
};

export type KnownBookingStatus = "unconfirmed" | "checked-in" | "checked-out";
export type BookingListQuery = {
  filter: { field: "status"; value: KnownBookingStatus } | null;
  sortBy: {
    field: "startDate" | "totalPrice";
    direction: "asc" | "desc";
  };
  page: number;
};
export type BookingListResult = { data: BookingListItem[]; count: number };
