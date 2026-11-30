import { MultiPick } from "@/shared/ui/MultiPick";

interface Props {
  servers: { id: string; name: string }[];
  value: string[];
  onChange: (ids: string[]) => void;
}

export function ServerPicker({ servers, value, onChange }: Props) {
  return (
    <div>
      <p className="font-medium">Only these servers</p>
      <p className="mb-2 text-[13px] text-muted">Leave empty for every server the bot is in.</p>
      <MultiPick items={servers.map((server) => ({ ...server, color: "#8e95a5" }))} selected={value} onChange={onChange} />
    </div>
  );
}
