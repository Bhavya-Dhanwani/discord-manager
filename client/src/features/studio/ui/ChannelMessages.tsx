import { Pencil, Trash2 } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Empty } from "@/shared/ui/Empty";
import { Load } from "@/shared/ui/Load";
import type { Composer } from "../hooks/useComposer";
import { MessagePreview } from "./MessagePreview";

/** The latest messages of the chosen channel, to edit, copy or remove. */
export function ChannelMessages({ composer }: { composer: Composer }) {
  return (
    <Card title="In this channel" hint="The last 30 messages. Messages from this workspace can be edited.">
      {!composer.channelId ? <Empty text="Choose a channel to see its messages." /> : (
        <Load query={composer.history}>
          {() => !composer.messages?.length ? <Empty text="No messages here yet." /> : (
            <ul className="flex flex-col gap-4">
              {composer.messages.map((message) => (
                <li key={message.id} className="flex flex-col gap-2">
                  <MessagePreview design={message.design} name={`${message.author} · ${new Date(message.createdAt).toLocaleString()}`} />
                  <div className="flex flex-wrap items-center gap-2">
                    {message.editable && <Button small onClick={() => composer.edit(message)}><Pencil size={13} /> Edit</Button>}
                    <Button small onClick={() => composer.load(message.design)}>Copy</Button>
                    <Button small tone="danger" disabled={composer.pending} onClick={() => composer.remove(message.id)}><Trash2 size={13} /> Delete</Button>
                    {message.attachments > 0 && <span className="text-[12px] text-muted">{message.attachments} file(s)</span>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Load>
      )}
    </Card>
  );
}
