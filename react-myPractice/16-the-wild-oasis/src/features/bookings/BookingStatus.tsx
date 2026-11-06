import Tag from "../../ui/Tag";

export default function BookingStatus({ status }: { status: string | null }) {
  const color = status === "unconfirmed" ? "blue" : status === "checked-in" ? "green" : "silver";
  return <Tag type={color}>{status?.replace(/-/g, " ") || "Unknown status"}</Tag>;
}
