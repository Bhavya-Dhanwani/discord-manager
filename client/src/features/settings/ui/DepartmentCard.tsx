import type { RoleOption } from "@/shared/api/server.api";
import { Button } from "@/shared/ui/Button";
import { Field } from "@/shared/ui/Field";
import type { Department } from "../api/config.types";

interface Props {
  roles: RoleOption[];
  value: Department;
  onChange: (value: Department) => void;
  onRemove: () => void;
}

export function DepartmentCard({ roles, value, onChange, onRemove }: Props) {
  return (
    <div className="flex flex-col gap-3 rounded-md border border-line p-3">
      <div className="grid gap-3 sm:grid-cols-[1fr_10rem]">
        <Field label="Department name">
          <input required maxLength={40} value={value.name} onChange={(event) => onChange({ ...value, name: event.target.value })} />
        </Field>
        <Field label="Points per rank">
          <input type="number" required min={0} max={100000} value={value.pointsPerRank} onChange={(event) => onChange({ ...value, pointsPerRank: Number(event.target.value) })} />
        </Field>
      </div>
      <Field label="Role everyone in this department gets" hint="Given to anyone holding one of the ranks, and taken back when they lose their last one. Give it what they should all have.">
        <select value={value.baseRoleId} onChange={(event) => onChange({ ...value, baseRoleId: event.target.value })}>
          <option value="">None</option>
          {roles.filter((role) => !value.roleIds.includes(role.id)).map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
        </select>
      </Field>
      <p className="text-sm text-muted">Ranks, lowest first</p>
      <ol className="flex flex-col gap-1">
        {value.roleIds.map((roleId, index) => (
          <li key={roleId} className="flex items-center justify-between gap-3 text-sm">
            <span>{index + 1}. {roles.find((role) => role.id === roleId)?.name ?? "Unavailable role"}</span>
            <Button disabled={value.roleIds.length === 1} onClick={() => onChange({ ...value, roleIds: value.roleIds.filter((id) => id !== roleId) })}>Remove rank</Button>
          </li>
        ))}
      </ol>
      <select aria-label="Add the next rank" value="" onChange={(event) => onChange({ ...value, roleIds: [...value.roleIds, event.target.value] })}>
        <option value="" disabled>Add the next rank…</option>
        {roles.filter((role) => !value.roleIds.includes(role.id)).map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
      </select>
      <Button tone="danger" className="self-start" onClick={onRemove}>Remove department</Button>
    </div>
  );
}
