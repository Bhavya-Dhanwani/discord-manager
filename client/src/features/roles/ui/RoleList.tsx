import { ChevronDown, ChevronUp, GripVertical, Lock, Users } from "lucide-react";
import { useDragOrder } from "@/shared/hooks/useDragOrder";
import { RoleDot } from "@/shared/ui/RoleDot";
import { SearchInput } from "@/shared/ui/SearchInput";
import type { useRoles } from "../hooks/useRoles";

export function RoleList({ roles }: { roles: ReturnType<typeof useRoles> }) {
  const drag = useDragOrder(roles.movable, roles.reorder);

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-3">
      <SearchInput label="Search roles" value={roles.search} onChange={roles.setSearch} />
      <p className="px-1 text-[12px] text-muted">Drag roles to change their order.</p>
      <ul className="flex max-h-[65dvh] flex-col gap-0.5 overflow-y-auto">
        {roles.shown.map((role) => {
          const active = role.id === roles.selectedId;
          const everyone = role.name === "@everyone";
          const open = role.editable || everyone;
          return (
            <li
              key={role.id}
              {...drag.row(role.id, roles.movable.includes(role.id) && !roles.search && !roles.moving)}
              className={`group flex items-center rounded-lg ${active ? "bg-accent/15" : "hover:bg-hover"} ${drag.over === role.id ? "ring-2 ring-inset ring-accent" : ""} ${drag.dragged === role.id ? "opacity-40" : ""}`}
            >
              <GripVertical aria-hidden size={14} className={`ml-1 shrink-0 ${roles.movable.includes(role.id) ? "cursor-grab text-muted" : "invisible"}`} />
              <button type="button" disabled={!open} aria-current={active} onClick={() => roles.setSelectedId(role.id)} className="flex min-w-0 flex-1 items-center gap-2.5 px-2.5 py-2 text-left disabled:opacity-50">
                <RoleDot color={role.color} />
                <span className={`min-w-0 flex-1 truncate font-medium ${active ? "text-accent-text" : ""}`}>{role.name}</span>
                {!open && <Lock aria-label="Managed or above the bot" size={13} />}
                <span className="flex items-center gap-1 text-[12px] text-muted"><Users aria-hidden size={12} />{role.memberCount}</span>
              </button>
              {role.editable && !everyone && (
                <span className="flex pr-1 lg:opacity-0 lg:focus-within:opacity-100 lg:group-hover:opacity-100">
                  <button type="button" aria-label={`Move ${role.name} up`} disabled={roles.moving} onClick={() => roles.move(role.id, "up")} className="rounded p-1 text-muted hover:text-text"><ChevronUp size={15} /></button>
                  <button type="button" aria-label={`Move ${role.name} down`} disabled={roles.moving} onClick={() => roles.move(role.id, "down")} className="rounded p-1 text-muted hover:text-text"><ChevronDown size={15} /></button>
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
