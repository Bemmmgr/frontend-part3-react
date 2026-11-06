import Button from "../../ui/Button";
import { BookingReadError } from "../../services/bookingReadError";

type Props = {
  error: Error | null;
  onRetry: () => void;
  isRetrying: boolean;
  hasCachedData?: boolean;
};

export default function BookingQueryError({
  error, onRetry, isRetrying, hasCachedData = false,
}: Props) {
  const unavailable = error instanceof BookingReadError &&
    (error.code === "invalid-id" || error.code === "not-found");
  return (
    <div role="alert">
      <p>
        {unavailable ? error.message : hasCachedData
          ? "Bookings could not be refreshed. Showing previously loaded data."
          : "Bookings could not be loaded. Please try again."}
      </p>
      {!unavailable && (
        <Button type="button" size="small" onClick={onRetry} disabled={isRetrying}>
          {isRetrying ? "Retrying…" : "Retry"}
        </Button>
      )}
    </div>
  );
}
