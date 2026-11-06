import Button from "../../ui/Button";

type Props = {
  onRetry: () => void;
  isRetrying: boolean;
  hasCachedData?: boolean;
};

export default function CabinQueryError({
  onRetry,
  isRetrying,
  hasCachedData = false,
}: Props) {
  return (
    <div role="alert">
      <p>
        {hasCachedData
          ? "Cabins could not be refreshed. Showing previously loaded data."
          : "Cabins could not be loaded. Please try again."}
      </p>
      <Button
        type="button"
        size="small"
        onClick={onRetry}
        disabled={isRetrying}
      >
        {isRetrying ? "Retrying…" : "Retry"}
      </Button>
    </div>
  );
}
