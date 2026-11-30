import type { Form } from "@/features/settings/api/config.types";
import type { Overview } from "@/shared/api/server.api";
import { ChannelSelect } from "@/shared/ui/ChannelSelect";
import { Check } from "@/shared/ui/Check";
import { Field } from "@/shared/ui/Field";
import { MultiPick } from "@/shared/ui/MultiPick";
import { ReviewSettings } from "./ReviewSettings";

/** Where the form lives, who may answer and what happens to the answers. */
export function FormRules({ overview, value, set }: { overview: Overview; value: Form; set: (change: Partial<Form>) => void }) {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Form channel"><ChannelSelect label="Form channel" channels={overview.channels} kind="text" value={value.channelId} emptyLabel="Choose a channel" onChange={(channelId) => set({ channelId })} /></Field>
        <Field label="Send answers to"><ChannelSelect label="Send answers to" channels={overview.channels} kind="text" value={value.resultsChannelId} emptyLabel="Choose a staff channel" onChange={(resultsChannelId) => set({ resultsChannelId })} /></Field>
      </div>
      <div className="divide-y divide-line">
        <Check label="Make the form channel read-only" hint="Members can press the button but cannot write there." checked={value.lockChannel} onChange={(lockChannel) => set({ lockChannel })} />
        <Check label="Accepting answers" hint="Post the form again after changing this, so the button updates." checked={value.open} onChange={(open) => set({ open })} />
        <Check label="Only one answer per member" checked={value.once} onChange={(once) => set({ once })} />
        <Check label="Staff approve or reject answers" hint="Needs the “Approve or reject form answers” bot permission." checked={value.review} onChange={(review) => set({ review })} />
      </div>
      {value.review && <ReviewSettings overview={overview} value={value.reviewing} onChange={(reviewing) => set({ reviewing })} />}
      <div><p className="mb-1.5 text-sm font-medium">Only these roles may answer (empty for everyone)</p><MultiPick items={overview.roles} selected={value.allowedRoleIds} onChange={(allowedRoleIds) => set({ allowedRoleIds })} /></div>
      <Field label={value.review ? "Role given when approved" : "Role given after answering"}>
        <select value={value.giveRoleId} onChange={(event) => set({ giveRoleId: event.target.value })}>
          <option value="">None</option>
          {overview.roles.filter((role) => role.assignable).map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
        </select>
      </Field>
      <Field label="Message after answering"><input maxLength={500} value={value.thanks} onChange={(event) => set({ thanks: event.target.value })} /></Field>
    </>
  );
}
