import styled from "styled-components";
import Table from "../../ui/Table";
import BookingStatus from "./BookingStatus";
import BookingRowActions from "./BookingRowActions";
import { bookingAmount, bookingDate, bookingRelativeDate } from "./bookingDisplay";
import type { BookingListItem } from "./bookingTypes";

const Cabin = styled.div`
  font-size: 1.6rem;
  font-weight: 600;
  color: var(--color-grey-600);
  font-family: "Sono";
`;

const Stacked = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.2rem;

  & span:first-child {
    font-weight: 500;
  }

  & span:last-child {
    color: var(--color-grey-500);
    font-size: 1.2rem;
  }
`;

const Amount = styled.div`
  font-family: "Sono";
  font-weight: 500;
`;

function BookingRow({ booking, readOnly = false }: { booking: BookingListItem; readOnly?: boolean }) {
  const { startDate, endDate, numNights, totalPrice, status, guests, cabins } = booking;
  return (
    <Table.Row>
      <Cabin>{cabins?.name ?? "Cabin unavailable"}</Cabin>
      <Stacked>
        <span>{guests?.fullName ?? "Guest unavailable"}</span>
        <span>{guests?.email ?? "Email unavailable"}</span>
      </Stacked>
      <Stacked>
        <span>{bookingRelativeDate(startDate)} &rarr; {numNights ?? "Unknown"} night stay</span>
        <span>{bookingDate(startDate)} &mdash; {bookingDate(endDate)}</span>
      </Stacked>
      <BookingStatus status={status} />
      <Amount>{bookingAmount(totalPrice)}</Amount>
      <BookingRowActions booking={booking} readOnly={readOnly} />
    </Table.Row>
  );
}
export default BookingRow;
