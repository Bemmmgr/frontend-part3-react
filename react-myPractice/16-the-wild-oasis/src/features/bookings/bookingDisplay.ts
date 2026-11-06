import { format, isToday, isValid, parseISO } from "date-fns";
import { formatCurrency, formatDistanceFromNow } from "../../utils/helpers";

function date(value: string | null): Date | null {
  if (value === null) return null;
  const parsed = parseISO(value);
  return isValid(parsed) ? parsed : null;
}

export function bookingDate(value: string | null, pattern = "MMM dd yyyy"): string {
  const parsed = date(value);
  return parsed ? format(parsed, pattern) : "Date unavailable";
}

export function bookingRelativeDate(value: string | null): string {
  const parsed = date(value);
  if (!parsed || value === null) return "Date unavailable";
  return isToday(parsed) ? "Today" : formatDistanceFromNow(value);
}

export function bookingAmount(value: number | null): string {
  return value === null ? "Unavailable" : formatCurrency(value);
}
