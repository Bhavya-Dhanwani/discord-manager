import { Minus, Plus } from "lucide-react";
import type { RoleOption } from "@/shared/api/server.api";
import { Menu } from "@/shared/ui/Menu";

interface Props {
  total: number;
  picked: string[];
  roles: RoleOption[];
  pending: boolean;
  onPickAll: (on: boolean) => void;
  onChange: (memberIds: string[], roleId: string, give: boolean) => void;
}

export function BulkBar({ total, picked, roles, pending, onPickAll, onChange }: Props) {
  const assignable = roles.filter((role) => role.assignable);

  return (
    <div className="flex min-h-10 flex-wrap items-center gap-3 px-4">
      <label className="flex items-center gap-3 text-[13px] text-muted">
        <input type="checkbox" className="size-4 accent-accent" checked={total > 0 && picked.length === total} onChange={(event) => onPickAll(event.target.checked)} />
        {picked.length ? `${picked.length} selected` : `Select all ${total}`}
      </label>
      {picked.length > 0 && (
        <>
          <Menu label="Give a role to the selected members" disabled={pending} trigger={<><Plus size={14} /> Give role</>} items={assignable} onPick={(roleId) => onChange(picked, roleId, true)} />
          <Menu label="Remove a role from the selected members" disabled={pending} trigger={<><Minus size={14} /> Remove role</>} items={assignable} onPick={(roleId) => onChange(picked, roleId, false)} />
        </>
      )}
    </div>
  );
}
