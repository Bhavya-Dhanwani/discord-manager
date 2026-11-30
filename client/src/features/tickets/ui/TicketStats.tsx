import { stateOf, type Ticket } from "../hooks/useTickets";

interface Props {
  tickets: Ticket[];
  rating: { average: number; count: number };
}

export function TicketStats({ tickets, rating }: Props) {
  const stats = [
    ["Waiting to be claimed", tickets.filter((ticket) => stateOf(ticket) === "waiting").length, "text-warn"],
    ["In progress", tickets.filter((ticket) => stateOf(ticket) === "claimed").length, "text-accent-text"],
    ["Total tickets", tickets.length, "text-text"],
    [`Rating from ${rating.count} review(s)`, rating.count ? `${rating.average.toFixed(1)} ★` : "–", "text-ok"],
  ] as const;

  return (
    <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {stats.map(([label, value, tone]) => (
        <div key={label} className="rounded-xl border border-line bg-surface p-4">
          <dd className={`text-2xl font-semibold ${tone}`}>{value}</dd>
          <dt className="text-[13px] text-muted">{label}</dt>
        </div>
      ))}
    </dl>
  );
}
