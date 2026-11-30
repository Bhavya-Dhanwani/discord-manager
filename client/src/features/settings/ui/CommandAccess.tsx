import type { Overview } from "@/shared/api/server.api";
import { useMemberNames } from "@/shared/hooks/useMemberNames";
import { Chip } from "@/shared/ui/Chip";
import { Field } from "@/shared/ui/Field";
import { MemberPicker } from "@/shared/ui/MemberPicker";
import { MultiPick } from "@/shared/ui/MultiPick";
import type { CustomCommand } from "../api/config.types";

interface Props {
  overview: Overview;
  value: CustomCommand;
  onChange: (change: Partial<CustomCommand>) => void;
}

/** Who may run a custom command, where, and how often. */
export function CommandAccess({ overview, value, onChange }: Props) {
  const nameOf = useMemberNames(value.allowedUserIds);
  const open = value.target === "self" && value.steps.every((step) => step.type === "dm");

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="font-medium">Who may use it</p>
        <p className="mb-1.5 text-[13px] text-muted">
          Choose roles or members here, or give “Use /{value.name}” on the Bot permissions page. With nobody chosen, {open ? "everyone may use it." : "only administrators may."}
        </p>
        <MultiPick items={overview.roles} selected={value.allowedRoleIds} onChange={(allowedRoleIds) => onChange({ allowedRoleIds })} />
      </div>
      <div className="flex flex-col gap-2">
        <p className="font-medium">Members who may use it</p>
        {value.allowedUserIds.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {value.allowedUserIds.map((id) => <Chip key={id} name={nameOf(id)} onRemove={() => onChange({ allowedUserIds: value.allowedUserIds.filter((other) => other !== id) })} />)}
          </div>
        )}
        <MemberPicker label="Add a member by name" onPick={(id) => onChange({ allowedUserIds: [...new Set([...value.allowedUserIds, id])] })} />
      </div>
      <div>
        <p className="font-medium">Only in these channels</p>
        <p className="mb-1.5 text-[13px] text-muted">Leave empty for every channel.</p>
        <MultiPick items={overview.channels.filter((channel) => channel.type === "text")} selected={value.channelIds} onChange={(channelIds) => onChange({ channelIds })} />
      </div>
      <Field label="Seconds to wait before the same person can use it again (0 for none)">
        <input type="number" min={0} max={86400} value={value.cooldownSeconds} onChange={(event) => onChange({ cooldownSeconds: Math.trunc(Number(event.target.value)) })} />
      </Field>
    </div>
  );
}
