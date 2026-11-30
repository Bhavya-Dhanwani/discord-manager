import type { ChannelOption } from "@/shared/api/server.api";
import { Card } from "@/shared/ui/Card";
import { ChannelSelect } from "@/shared/ui/ChannelSelect";
import { Field } from "@/shared/ui/Field";
import { SaveBar } from "@/shared/ui/SaveBar";
import type { Channel, useChannelEditor } from "../hooks/useChannels";

interface Props {
  channel: Channel;
  channels: ChannelOption[];
  editor: ReturnType<typeof useChannelEditor>;
}

export function ChannelDetails({ channel, channels, editor }: Props) {
  const { draft, set } = editor;
  return (
    <form onSubmit={(event) => { event.preventDefault(); editor.save(); }}>
      <Card title="Details">
        <div className="flex flex-col gap-4">
          <Field label="Name"><input required maxLength={100} value={draft.name} onChange={(event) => set({ name: event.target.value })} /></Field>
          {channel.type !== "category" && (
            <Field label="Category"><ChannelSelect channels={channels} kind="category" value={draft.parentId} onChange={(parentId) => set({ parentId })} /></Field>
          )}
          {["text", "announcement", "forum"].includes(channel.type) && (
            <Field label="Topic"><input maxLength={1024} value={draft.topic} onChange={(event) => set({ topic: event.target.value })} /></Field>
          )}
        </div>
      </Card>
      <SaveBar changed={editor.changed} pending={editor.pending} onReset={editor.reset} />
    </form>
  );
}
