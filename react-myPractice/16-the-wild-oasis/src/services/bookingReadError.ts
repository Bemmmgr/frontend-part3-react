export class BookingReadError extends Error {
  constructor(
    public readonly code: "invalid-id" | "not-found" | "load" | "invalid-data",
    message: string,
  ) {
    super(message);
    this.name = "BookingReadError";
  }
}
