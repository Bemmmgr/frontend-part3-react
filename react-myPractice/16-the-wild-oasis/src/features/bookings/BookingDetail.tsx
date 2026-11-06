import styled from "styled-components";
import Row from "../../ui/Row";
import Heading from "../../ui/Heading";
import Spinner from "../../ui/Spinner";
import ButtonText from "../../ui/ButtonText";
import BookingDataBox from "./BookingDataBox";
import BookingStatus from "./BookingStatus";
import BookingDetailActions from "./BookingDetailActions";
import BookingQueryError from "./BookingQueryError";
import { useBooking } from "./useBooking";
import { useMoveBack } from "../../hooks/useMoveBack";

const HeadingGroup = styled.div`
  display: flex;
  gap: 2.4rem;
  align-items: center;
`;

function BookingDetail() {
  const { booking, isLoading, isError, error, isFetching, refetch } = useBooking();
  const moveBack = useMoveBack();
  if (isLoading) return <Spinner role="status" aria-label="Loading booking" />;
  if (isError || !booking) return (
    <>
      <BookingQueryError error={error} onRetry={() => void refetch()} isRetrying={isFetching} />
      <ButtonText onClick={moveBack}>&larr; Back</ButtonText>
    </>
  );
  return (
    <>
      <Row type="horizontal">
        <HeadingGroup>
          <Heading as="h1" type="h1">Booking #{booking.id}</Heading>
          <BookingStatus status={booking.status} />
        </HeadingGroup>
        <ButtonText onClick={moveBack}>&larr; Back</ButtonText>
      </Row>
      <BookingDataBox booking={booking} />
      <BookingDetailActions booking={booking} />
    </>
  );
}
export default BookingDetail;
