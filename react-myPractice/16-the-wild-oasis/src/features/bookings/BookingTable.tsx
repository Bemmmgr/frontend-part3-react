import Table from "../../ui/Table";
import Menus from "../../ui/Menus";
import Empty from "../../ui/Empty";
import BookingRow from "./BookingRow";

import { useBookings } from "./useBookings";
import Spinner from "../../ui/Spinner";
import Pagination from "../../ui/Pagination";
import BookingQueryError from "./BookingQueryError";
import type { BookingListItem } from "./bookingTypes";

function BookingTable() {
  const { bookings, isLoading, count, page, isError, error, isFetching, refetch } = useBookings();

  if (isLoading) return <Spinner role="status" aria-label="Loading bookings" />;
  const queryError = (
    <BookingQueryError error={error} onRetry={() => void refetch()}
      isRetrying={isFetching} hasCachedData={bookings !== undefined} />
  );
  if (!bookings || count === undefined) return queryError;

  return (
    <>
    {isError && queryError}
    {!bookings.length ? <Empty resourceName="bookings" /> : (
    <Menus>
      <Table columns="0.6fr 2fr 2.4fr 1.4fr 1fr 3.2rem">
        <Table.Header>
          <div>Cabin</div>
          <div>Guest</div>
          <div>Dates</div>
          <div>Status</div>
          <div>Amount</div>
          <div></div>
        </Table.Header>

        <Table.Body
          data={bookings}
          render={(booking: BookingListItem) => (
            <BookingRow key={booking.id} booking={booking} readOnly={isError} />
          )}
        />

        <Table.Footer>
          <Pagination count={count} currentPage={page} />
        </Table.Footer>
      </Table>
    </Menus>
    )}
    </>
  );
}

export default BookingTable;
