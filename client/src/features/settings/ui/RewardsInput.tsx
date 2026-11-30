import type { RoleOption } from "@/shared/api/server.api";
import { Button } from "@/shared/ui/Button";
import type { RoleReward } from "../api/config.types";

interface Props {
  roles: RoleOption[];
  value: RoleReward[];
  onChange: (value: RoleReward[]) => void;
}

export function RewardsInput({ roles, value, onChange }: Props) {
  const available = roles.filter((role) => role.assignable);
  const edit = (index: number, change: Partial<RoleReward>) =>
    onChange(value.map((item, position) => (position === index ? { ...item, ...change } : item)));

  return (
    <div className="flex flex-col gap-2">
      {value.map((reward, index) => (
        <div key={index} className="flex items-center gap-2">
          <span className="text-sm text-muted">Level</span>
          <input type="number" aria-label="Level" min={1} max={1000} className="!w-24" value={reward.level} onChange={(event) => edit(index, { level: Number(event.target.value) })} />
          <select aria-label="Role" value={reward.roleId} onChange={(event) => edit(index, { roleId: event.target.value })}>
            {available.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
          </select>
          <Button tone="danger" onClick={() => onChange(value.filter((_, position) => position !== index))}>Remove</Button>
        </div>
      ))}
      <Button className="self-start" disabled={!available.length} onClick={() => onChange([...value, { level: 5, roleId: available[0].id }])}>
        Add reward
      </Button>
    </div>
  );
}
