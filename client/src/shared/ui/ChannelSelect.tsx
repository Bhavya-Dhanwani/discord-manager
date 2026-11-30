import type { ChannelOption } from "@/shared/api/server.api";

interface Props {
  label?: string;
  channels: ChannelOption[];
  kind: ChannelOption["type"];
  value: string;
  emptyLabel?: string;
  onChange: (id: string) => void;
}

export function ChannelSelect({ label, channels, kind, value, emptyLabel = "None", onChange }: Props) {
  return (
    <select aria-label={label ?? emptyLabel} value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">{emptyLabel}</option>
      {channels.filter((channel) => channel.type === kind).map((channel) => (
        <option key={channel.id} value={channel.id}>{channel.name}</option>
      ))}
    </select>
  );
}
