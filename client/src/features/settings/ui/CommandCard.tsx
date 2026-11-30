import { Trash2 } from "lucide-react";
import { useState } from "react";
import type { Overview } from "@/shared/api/server.api";
import { Button } from "@/shared/ui/Button";
import { ChannelSelect } from "@/shared/ui/ChannelSelect";
import { Check } from "@/shared/ui/Check";
import { Field } from "@/shared/ui/Field";
import { MultiPick } from "@/shared/ui/MultiPick";
import type { CustomCommand } from "../api/config.types";
import { STEP_KINDS } from "../state/steps";
import { CommandAccess } from "./CommandAccess";
import { StepList } from "./StepList";

interface Props {
  overview: Overview;
  value: CustomCommand;
  onChange: (value: CustomCommand) => void;
  onRemove: () => void;
}

export function CommandCard({ overview, value, onChange, onRemove }: Props) {
  const set = (change: Partial<CustomCommand>) => onChange({ ...value, ...change });
  const givable = overview.roles.filter((role) => role.assignable);
  // only a brand new command starts unfolded; typing must not fold it again
  const [startOpen] = useState(() => value.name.startsWith("command-"));

  return (
    <details open={startOpen} className="rounded-xl border border-l-4 border-line bg-raised" style={{ borderLeftColor: value.color }}>
      <summary className="flex items-center justify-between gap-3 px-4 py-3">
        <span className="min-w-0 truncate font-semibold">/{value.name || "…"} <span className="font-normal text-muted">{value.description}</span></span>
        <Button small tone="ghost" aria-label={`Remove /${value.name}`} onClick={onRemove}><Trash2 size={14} /></Button>
      </summary>
      <div className="flex flex-col gap-4 border-t border-line p-4">
        <div className="grid gap-3 sm:grid-cols-[12rem_1fr]">
          <Field label="Command name">
            <input required maxLength={32} pattern="[a-z0-9_\-]+" title="Small letters, numbers, - or _" value={value.name} onChange={(event) => set({ name: event.target.value.toLowerCase().replace(/\s+/g, "-") })} />
          </Field>
          <Field label="What it does (shown in Discord)">
            <input required maxLength={100} value={value.description} onChange={(event) => set({ description: event.target.value })} />
          </Field>
        </div>
        <Field label="Who it acts on">
          <select value={value.target} onChange={(event) => {
            const target = event.target.value as CustomCommand["target"];
            set({ target, steps: target === "member" ? value.steps : value.steps.filter((step) => !STEP_KINDS[step.type].member) });
          }}>
            <option value="self">The person who uses it</option>
            <option value="member">A member they choose</option>
          </select>
        </Field>
        <div><p className="mb-1.5 font-medium">Gives these roles</p><MultiPick items={givable} selected={value.giveRoleIds} onChange={(giveRoleIds) => set({ giveRoleIds })} /></div>
        <div><p className="mb-1.5 font-medium">Removes these roles</p><MultiPick items={givable} selected={value.removeRoleIds} onChange={(removeRoleIds) => set({ removeRoleIds })} /></div>
        <Check label="Using it again takes the roles back" checked={value.toggle} onChange={(toggle) => set({ toggle })} />
        <Field label="Ask for some text (optional)" hint="Type the label to show, such as Reason. What is typed fills in {text}.">
          <input maxLength={100} value={value.input} onChange={(event) => set({ input: event.target.value })} />
        </Field>
        <div>
          <p className="font-medium">What else it does</p>
          <p className="mb-1.5 text-[13px] text-muted">Actions run from top to bottom, after the roles.</p>
          <StepList roles={overview.roles} channels={overview.channels} target={value.target} value={value.steps} onChange={(steps) => set({ steps })} />
        </div>
        <CommandAccess overview={overview} value={value} onChange={set} />
        <div className="grid gap-3 sm:grid-cols-[1fr_6rem]">
          <Field label="Reply title (optional)"><input maxLength={100} value={value.title} onChange={(event) => set({ title: event.target.value })} /></Field>
          <Field label="Colour"><input type="color" value={value.color} onChange={(event) => set({ color: event.target.value })} /></Field>
        </div>
        <Field label="Reply message. {user}, {actor}, {server}, {channel}, {count} and {text} are filled in, here and in actions.">
          <textarea rows={3} maxLength={1800} value={value.reply} onChange={(event) => set({ reply: event.target.value })} />
        </Field>
        <Field label="Post the reply in a channel (optional)">
          <ChannelSelect channels={overview.channels} kind="text" value={value.channelId} emptyLabel="Where the command was used" onChange={(channelId) => set({ channelId })} />
        </Field>
        <Check label="Only the person using it sees the reply" checked={value.private} onChange={(on) => set({ private: on })} />
      </div>
    </details>
  );
}
