import type { FormReview } from "@/features/settings/api/config.types";
import type { Overview } from "@/shared/api/server.api";
import { ChannelSelect } from "@/shared/ui/ChannelSelect";
import { Check } from "@/shared/ui/Check";
import { Field } from "@/shared/ui/Field";
import { MultiPick } from "@/shared/ui/MultiPick";

interface Props {
  overview: Overview;
  value: FormReview;
  onChange: (value: FormReview) => void;
}

/** What the two review buttons say and do. */
export function ReviewSettings({ overview, value, onChange }: Props) {
  const set = (change: Partial<FormReview>) => onChange({ ...value, ...change });
  const roles = (label: string, key: "removeRoleId" | "rejectRoleId") => (
    <Field label={label}>
      <select value={value[key]} onChange={(event) => set({ [key]: event.target.value })}>
        <option value="">None</option>
        {overview.roles.filter((role) => role.assignable).map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
      </select>
    </Field>
  );

  return (
    <fieldset className="flex flex-col gap-3 rounded-lg border border-line p-3">
      <legend className="px-1 text-sm font-semibold">Approving and rejecting</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Approve button text"><input required maxLength={80} value={value.approveLabel} onChange={(event) => set({ approveLabel: event.target.value })} /></Field>
        <Field label="Reject button text"><input required maxLength={80} value={value.rejectLabel} onChange={(event) => set({ rejectLabel: event.target.value })} /></Field>
      </div>
      <div>
        <p className="mb-1.5 text-sm font-medium">Roles that may decide, besides the bot permission</p>
        <MultiPick items={overview.roles} selected={value.reviewerRoleIds} onChange={(reviewerRoleIds) => set({ reviewerRoleIds })} />
      </div>
      <Field label="Ask the reviewer for a reason">
        <select value={value.askReason} onChange={(event) => set({ askReason: event.target.value as FormReview["askReason"] })}>
          <option value="never">Never</option><option value="reject">When rejecting</option><option value="always">Always</option>
        </select>
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        {roles("Role removed on approval", "removeRoleId")}
        {roles("Role given on rejection", "rejectRoleId")}
      </div>
      <Check label="Tell the member by private message" hint="{form}, {server}, {user} and {reason} are filled in." checked={value.notify} onChange={(notify) => set({ notify })} />
      {value.notify && (
        <>
          <Field label="Message when approved"><textarea rows={2} maxLength={1000} value={value.approveMessage} onChange={(event) => set({ approveMessage: event.target.value })} /></Field>
          <Field label="Message when rejected"><textarea rows={2} maxLength={1000} value={value.rejectMessage} onChange={(event) => set({ rejectMessage: event.target.value })} /></Field>
        </>
      )}
      <Field label="Announce approvals in"><ChannelSelect label="Announce approvals in" channels={overview.channels} kind="text" value={value.announceChannelId} emptyLabel="Nowhere" onChange={(announceChannelId) => set({ announceChannelId })} /></Field>
      {value.announceChannelId && <Field label="Announcement"><textarea rows={2} maxLength={1000} value={value.announceMessage} onChange={(event) => set({ announceMessage: event.target.value })} /></Field>}
    </fieldset>
  );
}
