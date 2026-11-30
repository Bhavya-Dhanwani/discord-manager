import type { ChannelOption } from "@/shared/api/server.api";
import { Card } from "@/shared/ui/Card";
import { ChannelSelect } from "@/shared/ui/ChannelSelect";
import { Field } from "@/shared/ui/Field";
import { SaveBar } from "@/shared/ui/SaveBar";
import type { Assets } from "../hooks/useAssets";
import { useServerForm } from "../hooks/useServerForm";
import { PictureField } from "./PictureField";

const LEVELS = ["None", "Verified email", "Member for 5 minutes", "Member for 10 minutes", "Verified phone"];

export function ServerProfile({ server, channels }: { server: Assets["server"]; channels: ChannelOption[] }) {
  const form = useServerForm(server);
  const { draft, set } = form;

  return (
    <>
      <Card title="Pictures" hint="Changes apply immediately. Banners need server boosts.">
        <div className="flex flex-col gap-4 sm:flex-row">
          <PictureField field="icon" label="Server icon" url={server.iconUrl} />
          <div className="flex-1"><PictureField field="banner" label="Banner" url={server.bannerUrl} /></div>
        </div>
      </Card>
      <form onSubmit={(event) => { event.preventDefault(); form.save(); }}>
        <Card title="Details">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Server name"><input required minLength={2} maxLength={100} value={draft.name} onChange={(event) => set({ name: event.target.value })} /></Field>
            <Field label="Verification level">
              <select value={draft.verificationLevel} onChange={(event) => set({ verificationLevel: Number(event.target.value) })}>
                {LEVELS.map((label, level) => <option key={label} value={level}>{label}</option>)}
              </select>
            </Field>
            <Field label="System messages channel">
              <ChannelSelect channels={channels} kind="text" value={draft.systemChannelId} onChange={(systemChannelId) => set({ systemChannelId })} />
            </Field>
            <Field label="Away (AFK) voice channel">
              <ChannelSelect channels={channels} kind="voice" value={draft.afkChannelId} onChange={(afkChannelId) => set({ afkChannelId })} />
            </Field>
            {server.features.includes("COMMUNITY") && (
              <div className="sm:col-span-2">
                <Field label="Description"><input maxLength={120} value={draft.description} onChange={(event) => set({ description: event.target.value })} /></Field>
              </div>
            )}
          </div>
        </Card>
        <SaveBar changed={form.changed} pending={form.pending} onReset={form.reset} />
      </form>
    </>
  );
}
