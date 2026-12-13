export function SeatsBadge({ seats }: { seats: number }) {
  if (seats === 0)
    return (
      <span className="rounded-full bg-danger-tint px-2.5 py-1 text-xs font-bold text-danger">
        Sold out
      </span>
    );
  if (seats <= 20)
    return (
      <span className="rounded-full bg-marigold-tint px-2.5 py-1 text-xs font-bold text-marigold-ink">
        Only {seats} left
      </span>
    );
  return (
    <span className="rounded-full bg-ok-tint px-2.5 py-1 text-xs font-bold text-ok">
      {seats} seats left
    </span>
  );
}
