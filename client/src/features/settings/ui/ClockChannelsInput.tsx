import { Trash2 } from "lucide-react";
import type { ChannelOption } from "@/shared/api/server.api";
import { Button } from "@/shared/ui/Button";
import type { ClockChannel } from "../api/config.types";

interface Props {
  channels: ChannelOption[];
  value: ClockChannel[];
  onChange: (value: ClockChannel[]) => void;
}

export function ClockChannelsInput({ channels, value, onChange }: Props) {
  if (!value.length) return <p className="text-[13px] text-muted">No clock channels yet. Create them with Set up server.</p>;
  return (
    <ul className="flex flex-col gap-2">
      {value.map((item, index) => {
        const current = channels.find((channel) => channel.id === item.id)?.name ?? "deleted channel";
        return (
          <li key={item.id} className="flex flex-wrap items-center gap-2">
            <input aria-label={`Name pattern of ${current}`} required maxLength={80} className="!w-auto min-w-0 flex-1" value={item.template} onChange={(event) => onChange(value.map((entry, position) => (position === index ? { ...entry, template: event.target.value } : entry)))} />
            <span className="w-40 truncate text-[13px] text-muted">now: {current}</span>
            <Button tone="ghost" aria-label={`Stop updating ${current}`} onClick={() => onChange(value.filter((_, position) => position !== index))}><Trash2 size={15} /></Button>
          </li>
        );
      })}
    </ul>
  );
}
