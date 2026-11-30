import { Trash2 } from "lucide-react";
import type { ChannelOption, RoleOption } from "@/shared/api/server.api";
import { Button } from "@/shared/ui/Button";
import { ChannelSelect } from "@/shared/ui/ChannelSelect";
import { Field } from "@/shared/ui/Field";
import type { CommandStep } from "../api/config.types";
import { STEP_KINDS } from "../state/steps";

interface Props {
  roles: RoleOption[];
  channels: ChannelOption[];
  value: CommandStep;
  onChange: (value: CommandStep) => void;
  onRemove: () => void;
}

export function StepRow({ roles, channels, value, onChange, onRemove }: Props) {
  const kind = STEP_KINDS[value.type];
  const set = (change: Partial<CommandStep>) => onChange({ ...value, ...change });

  return (
    <li className="flex flex-col gap-3 rounded-lg border border-line p-3">
      <div className="flex items-center justify-between gap-3">
        <span className="font-medium">{kind.label}</span>
        <Button small tone="ghost" aria-label={`Remove ${kind.label}`} onClick={onRemove}><Trash2 size={14} /></Button>
      </div>
      {kind.channel && (
        <ChannelSelect label="Channel" channels={channels} kind={kind.channel} value={value.channelId} emptyLabel={kind.channel === "voice" ? "Choose a voice channel" : "Where the command was used"} onChange={(channelId) => set({ channelId })} />
      )}
      {kind.amount && (
        <Field label={kind.amount}><input type="number" required value={value.amount} onChange={(event) => set({ amount: Math.trunc(Number(event.target.value)) })} /></Field>
      )}
      {kind.text && (
        <Field label={kind.text}><input maxLength={1800} value={value.text} onChange={(event) => set({ text: event.target.value })} /></Field>
      )}
      {kind.results && (
        <>
          <Field label="Show them as">
            <select value={value.format} onChange={(event) => set({ format: event.target.value as CommandStep["format"] })}>
              <option value="view">A list in Discord</option><option value="csv">A spreadsheet (CSV)</option><option value="html">A web page (HTML)</option>
            </select>
          </Field>
          <Field label="Only members with this role (optional)">
            <select value={value.roleId} onChange={(event) => set({ roleId: event.target.value })}>
              <option value="">Everyone</option>
              {roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
            </select>
          </Field>
          <p className="text-[13px] text-muted">If the command acts on a member you choose, only their answers are shown. Only the person using the command sees them.</p>
        </>
      )}
    </li>
  );
}
