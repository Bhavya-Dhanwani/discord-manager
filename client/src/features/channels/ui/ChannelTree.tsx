import { ChevronDown, GripVertical, Hash, Lock, Megaphone, MessagesSquare, Plus, Radio, Volume2 } from "lucide-react";
import { useDragOrder } from "@/shared/hooks/useDragOrder";
import type { Channel } from "../hooks/useChannels";

const ICON = { text: Hash, voice: Volume2, category: ChevronDown, announcement: Megaphone, forum: MessagesSquare, stage: Radio };

interface Props {
  channels: Channel[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onReorder: (ids: string[], movedId: string, targetId: string) => void;
  onAdd: (categoryId: string) => void;
  moving: boolean;
}

export function ChannelTree({ channels, selectedId, onSelect, onReorder, onAdd, moving }: Props) {
  const drag = useDragOrder(channels.map((channel) => channel.id), onReorder);

  return (
    <ul className="flex max-h-[70dvh] flex-col gap-0.5 overflow-y-auto rounded-xl border border-line bg-surface p-3">
      {channels.map((channel) => {
        const Icon = ICON[channel.type];
        const active = channel.id === selectedId;
        const category = channel.type === "category";
        // private when @everyone cannot see it
        const hidden = channel.overwrites.some((item) => item.name === "@everyone" && item.deny.includes("ViewChannel"));
        return (
          <li
            key={channel.id}
            {...drag.row(channel.id, !moving)}
            className={`flex items-center rounded-lg ${category ? "mt-2 first:mt-0" : channel.parentId ? "ml-4" : ""} ${drag.over === channel.id ? "ring-2 ring-inset ring-accent" : ""} ${drag.dragged === channel.id ? "opacity-40" : ""}`}
          >
            <GripVertical aria-hidden size={13} className="shrink-0 cursor-grab text-muted/60" />
            <button type="button" aria-current={active} onClick={() => onSelect(channel.id)} className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left ${active ? "bg-accent/15 text-accent-text" : "hover:bg-hover"} ${category ? "text-[11px] font-semibold uppercase tracking-wider text-muted" : "font-medium"}`}>
              <Icon aria-hidden size={category ? 12 : 16} className="shrink-0 text-muted" />
              <span className="min-w-0 flex-1 truncate">{channel.name}</span>
              {hidden && <Lock aria-label="Private" size={13} className="shrink-0 text-muted" />}
            </button>
            {category && (
              <button type="button" aria-label={`Add a channel in ${channel.name}`} title="Add a channel here" onClick={() => onAdd(channel.id)} className="shrink-0 rounded p-1 text-muted hover:bg-hover hover:text-text"><Plus size={14} /></button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
