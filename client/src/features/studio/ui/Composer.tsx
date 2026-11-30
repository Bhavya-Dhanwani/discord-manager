import { Plus, Save, Send } from "lucide-react";
import type { ChannelOption, RoleOption } from "@/shared/api/server.api";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { ChannelSelect } from "@/shared/ui/ChannelSelect";
import { Check } from "@/shared/ui/Check";
import { Field } from "@/shared/ui/Field";
import { NEW_EMBED } from "../api/studio.types";
import type { Composer as State } from "../hooks/useComposer";
import { ButtonsEditor } from "./ButtonsEditor";
import { EmbedEditor } from "./EmbedEditor";
import { MenuEditor } from "./MenuEditor";

export function Composer({ composer, channels, roles }: { composer: State; channels: ChannelOption[]; roles: RoleOption[] }) {
  const { design, setDesign, editing, as, setAs } = composer;

  return (
    <Card title={editing ? "Edit message" : "New message"} action={(editing || design.content || design.embeds.length > 0) && <Button small tone="ghost" onClick={composer.clear}>Start over</Button>}>
      <form className="flex flex-col gap-4" onSubmit={(event) => { event.preventDefault(); composer.send(); }}>
        <Field label="Channel"><ChannelSelect channels={channels} kind="text" value={composer.channelId} emptyLabel="Choose a channel" onChange={composer.setChannelId} /></Field>
        <Field label="Message"><textarea rows={4} maxLength={2000} value={design.content} onChange={(event) => setDesign({ ...design, content: event.target.value })} /></Field>
        {design.embeds.map((embed, index) => (
          <EmbedEditor
            key={index}
            index={index}
            value={embed}
            onChange={(next) => setDesign({ ...design, embeds: design.embeds.map((item, position) => (position === index ? next : item)) })}
            onRemove={() => setDesign({ ...design, embeds: design.embeds.filter((_, position) => position !== index) })}
          />
        ))}
        <Button small className="self-start" disabled={design.embeds.length >= 5} onClick={() => setDesign({ ...design, embeds: [...design.embeds, NEW_EMBED] })}><Plus size={14} /> Add coloured card</Button>
        <ButtonsEditor roles={roles} value={design.buttons} onChange={(buttons) => setDesign({ ...design, buttons })} />
        <MenuEditor roles={roles} value={design.menu} onChange={(menu) => setDesign({ ...design, menu })} />
        {!editing && (
          <details className="rounded-xl bg-raised p-3">
            <summary className="font-medium">Send under another name (webhook)</summary>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Field label="Name"><input maxLength={80} value={as.name} onChange={(event) => setAs({ ...as, name: event.target.value })} /></Field>
              <Field label="Picture link"><input type="url" placeholder="https://" value={as.avatarUrl} onChange={(event) => setAs({ ...as, avatarUrl: event.target.value })} /></Field>
            </div>
          </details>
        )}
        <Check label="Allow pings" hint="Let @everyone, roles and members in this message be notified." checked={composer.pings} onChange={composer.setPings} />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" tone="primary" disabled={!composer.ready || composer.pending}><Send size={15} /> {editing ? "Update message" : "Send"}</Button>
          <Button disabled={!design.content.trim() && !design.embeds.length} onClick={composer.save}><Save size={15} /> Save for later</Button>
        </div>
      </form>
    </Card>
  );
}
