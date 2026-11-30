import { Empty } from "@/shared/ui/Empty";
import { Load } from "@/shared/ui/Load";
import { Tabs } from "@/shared/ui/Tabs";
import { FILTERS, stateOf, useTickets } from "../hooks/useTickets";
import { TicketRow } from "./TicketRow";
import { TicketStats } from "./TicketStats";

export function TicketList() {
  const tickets = useTickets();

  return (
    <Load query={tickets.query}>
      {({ tickets: list, rating }) => {
        const shown = list.filter((ticket) => tickets.filter === "all" || stateOf(ticket) === tickets.filter);
        return (
          <>
            <TicketStats tickets={list} rating={rating} />
            <Tabs tabs={FILTERS} active={tickets.filter} onChange={tickets.setFilter} />
            {shown.length === 0 ? <Empty text="No tickets here. Post the ticket buttons from the panel tab." /> : (
              <ul className="grid gap-3 xl:grid-cols-2">
                {shown.map((ticket) => (
                  <TicketRow key={ticket._id} ticket={ticket} guildId={tickets.guildId} pending={tickets.pending} onChange={tickets.change} onDownload={tickets.download} />
                ))}
              </ul>
            )}
          </>
        );
      }}
    </Load>
  );
}
