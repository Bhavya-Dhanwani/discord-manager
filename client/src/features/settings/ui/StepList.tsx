import { Plus } from "lucide-react";
import type { ChannelOption, RoleOption } from "@/shared/api/server.api";
import { Menu } from "@/shared/ui/Menu";
import type { CommandStep, CustomCommand } from "../api/config.types";
import { STEP_KINDS } from "../state/steps";
import { StepRow } from "./StepRow";

interface Props {
  roles: RoleOption[];
  channels: ChannelOption[];
  target: CustomCommand["target"];
  value: CommandStep[];
  onChange: (value: CommandStep[]) => void;
}

export function StepList({ roles, channels, target, value, onChange }: Props) {
  const choices = Object.entries(STEP_KINDS)
    .filter(([, kind]) => target === "member" || !kind.member)
    .map(([id, kind]) => ({ id, name: kind.label }));
  const add = (id: string) => onChange([...value, { type: id as CommandStep["type"], text: "", amount: id === "timeout" || id === "purge" ? 10 : 0, channelId: "", format: "view", roleId: "" }]);

  return (
    <div className="flex flex-col items-start gap-2">
      <ol className="flex w-full flex-col gap-2 empty:hidden">
        {value.map((step, index) => (
          <StepRow
            key={index}
            roles={roles}
            channels={channels}
            value={step}
            onChange={(next) => onChange(value.map((item, position) => (position === index ? next : item)))}
            onRemove={() => onChange(value.filter((_, position) => position !== index))}
          />
        ))}
      </ol>
      <Menu label="Add an action" trigger={<><Plus size={14} /> Add an action</>} items={choices} disabled={value.length >= 10} onPick={add} />
    </div>
  );
}
