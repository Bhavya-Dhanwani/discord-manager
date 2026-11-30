import { Send } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { ChannelSelect } from "@/shared/ui/ChannelSelect";
import { Load } from "@/shared/ui/Load";
import { useTicketPanel } from "../hooks/useTickets";

export function PostPanel({ unsaved }: { unsaved: boolean }) {
  const panel = useTicketPanel();

  return (
    <Card title="Post it" hint="Ticket threads will open under the channel you choose.">
      <Load query={panel.overview}>
        {({ channels }) => (
          <div className="flex flex-col gap-3 sm:flex-row">
            <ChannelSelect channels={channels} kind="text" value={panel.channelId} emptyLabel="Choose a channel" onChange={panel.setChannelId} />
            <Button tone="primary" className="whitespace-nowrap" disabled={!panel.channelId || panel.pending || unsaved} onClick={panel.post}>
              <Send size={15} /> {unsaved ? "Save first" : "Post to Discord"}
            </Button>
          </div>
        )}
      </Load>
    </Card>
  );
}
