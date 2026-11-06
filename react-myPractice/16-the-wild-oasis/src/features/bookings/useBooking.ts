import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { getBooking } from "../../services/apiBookingReads";
import type { BookingDetailData } from "./bookingTypes";

// 29011 -
export function useBooking() {
  const { bookingId } = useParams();

  const {
    isLoading,
    data: booking,
    error,
    isError,
    isFetching,
    refetch,
  } = useQuery<BookingDetailData, Error>({
    queryKey: ["booking", bookingId],
    // query func: responsible for actual querying: fetch data from api
    queryFn: () => getBooking(bookingId),
    retry: false,
  });

  return { isLoading, booking, error, isError, isFetching, refetch };
}
