import Button from "../../ui/Button";
import Modal from "../../ui/Modal";
import ButtonGroup from "../../ui/ButtonGroup";
import ConfirmDelete from "../../ui/ConfirmDelete";
import { useNavigate } from "react-router-dom";
import { useMoveBack } from "../../hooks/useMoveBack";
import { useDeleteBooking } from "./useDeleteBooking";
import { useCheckout } from "../check-in-out/useCheckout";
import { HiArrowUpOnSquare } from "react-icons/hi2";

/** @param {{ booking: import("./bookingTypes").BookingDetailData }} props */
function BookingDetailActions({ booking: { status, id: bookingId } }) {
  const { checkout, isCheckingOut } = useCheckout();
  const { deleteBooking, isDeleting } = useDeleteBooking();
  const moveBack = useMoveBack();
  const navigate = useNavigate();
  return (
    <ButtonGroup>
      {status === "unconfirmed" && (
        <Button onClick={() => navigate(`/checkin/${bookingId}`)}>
          Check in
        </Button>
      )}

      {/* 29014 - checking out a booking */}
      {status === "checked-in" && (
        <Button
          icon={<HiArrowUpOnSquare />}
          onClick={() => {
            checkout(bookingId);
          }}
          disabled={isCheckingOut}
        >
          Check out
        </Button>
      )}

      <Modal>
        <Modal.Open opens="delete">
          <Button variation="danger">Delete booking</Button>
        </Modal.Open>
        <Modal.Window name="delete">
          <ConfirmDelete
            resourceName="booking"
            disabled={isDeleting}
            onConfirm={() =>
              deleteBooking(bookingId, {
                onSettled: () => navigate(-1),
              })
            }
          />
        </Modal.Window>
      </Modal>

      <Button variation="secondary" onClick={moveBack}>
        Back
      </Button>
    </ButtonGroup>
  );
}
export default BookingDetailActions;
