import type { BookingDetailData, BookingListItem } from "../features/bookings/bookingTypes";
import { cabin } from "./cabinFixtures";

export function bookingDetail(overrides: Partial<BookingDetailData> = {}): BookingDetailData {
  return {
    id: 42,
    created_at: "2026-11-01T10:00:00+00:00",
    startDate: "2026-11-06T00:00:00",
    endDate: "2026-11-08T00:00:00",
    numNights: 2,
    numGuests: 2,
    cabinPrice: 200,
    extrasPrice: 0,
    totalPrice: 200,
    status: "unconfirmed",
    hasBreakfast: false,
    isPaid: false,
    observations: null,
    cabinId: 1,
    guestId: 2,
    cabins: cabin(),
    guests: {
      id: 2,
      created_at: "2026-10-01T10:00:00+00:00",
      fullName: "Test Guest",
      email: "guest@example.test",
      nationalID: "TEST-ID",
      nationality: "Netherlands",
      countryFlag: "https://example.test/flag.svg",
    },
    ...overrides,
  };
}

export function bookingListItem(overrides: Partial<BookingListItem> = {}): BookingListItem {
  const { id, created_at, startDate, endDate, numNights, numGuests, status, totalPrice } = bookingDetail();
  return {
    id, created_at, startDate, endDate, numNights, numGuests, status, totalPrice,
    cabins: { name: "001" },
    guests: { fullName: "Test Guest", email: "guest@example.test" },
    ...overrides,
  };
}
