import { Trash2, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/shared/ui/Button";
import { Load } from "@/shared/ui/Load";
import { Tabs } from "@/shared/ui/Tabs";
import { useChannelEditor, type Channel } from "../hooks/useChannels";
import { ChannelDetails } from "./ChannelDetails";
import { ChannelEmoji } from "./ChannelEmoji";
import { ChannelPermissions } from "./ChannelPermissions";

const TABS = ["permissions", "details"] as const;

export function ChannelEditor({ channel, onClose }: { channel: Channel; onClose: () => void }) {
  const editor = useChannelEditor(channel, onClose);
  const [tab, setTab] = useState<typeof TABS[number]>("permissions");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="min-w-0 flex-1 truncate text-lg font-semibold">{channel.name}</h2>
        <Button tone="danger" small disabled={editor.pending} onClick={editor.remove}><Trash2 size={14} /> Delete</Button>
        <Button tone="ghost" small aria-label="Close" onClick={onClose}><X size={16} /></Button>
      </div>
      <Tabs tabs={TABS} active={tab} onChange={setTab} />
      <Load query={editor.overview}>
        {({ channels, roles }) => tab === "permissions"
          ? <ChannelPermissions channel={channel} roles={[{ id: editor.guildId, name: "@everyone", color: "#000000", assignable: false }, ...roles]} editor={editor} />
          : <div className="flex flex-col gap-4"><ChannelEmoji channelId={channel.id} category={channel.type === "category"} /><ChannelDetails key={channel.name} channel={channel} channels={channels} editor={editor} /></div>}
      </Load>
    </div>
  );
}
