import { ArrowDown, ArrowUp, GripVertical, Pencil, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/shared/ui/Button";
import { RoleDot } from "@/shared/ui/RoleDot";
import type { SidebarRole, useSidebar } from "../hooks/useSidebar";
import { RoleStyle } from "./RoleStyle";

interface Props {
  role: SidebarRole;
  index: number;
  list: ReturnType<typeof useSidebar>;
}

export function ShownRole({ role, index, list }: Props) {
  const [editing, setEditing] = useState(false);

  return (
    <li className="flex flex-col gap-2 py-2">
    <div
      draggable={role.changeable && !editing}
      onDragStart={(event) => event.dataTransfer.setData("text/plain", String(index))}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => { event.preventDefault(); const from = event.dataTransfer.getData("text/plain"); if (from) list.move(Number(from), index); }}
      className="flex items-center gap-2"
    >
      <GripVertical aria-hidden size={15} className={role.changeable ? "cursor-grab text-muted" : "invisible"} />
      <RoleDot color={role.color} />
      <span className="min-w-0 flex-1 truncate">
        <span className="font-medium">{role.icon} {role.name}</span>
        <span className="text-[13px] text-muted"> · {role.memberCount} member(s){role.changeable ? "" : " · locked"}</span>
      </span>
      <Button small tone="ghost" aria-label={`Edit ${role.name}`} disabled={!role.changeable} onClick={() => setEditing(!editing)}><Pencil size={14} /></Button>
      <Button small tone="ghost" aria-label={`Move ${role.name} up`} disabled={!role.changeable || index === 0} onClick={() => list.move(index, index - 1)}><ArrowUp size={15} /></Button>
      <Button small tone="ghost" aria-label={`Move ${role.name} down`} disabled={!role.changeable || index === list.shown.length - 1} onClick={() => list.move(index, index + 1)}><ArrowDown size={15} /></Button>
      <Button small tone="ghost" aria-label={`Hide ${role.name}`} disabled={!role.changeable} onClick={() => list.hide(role.id)}><X size={15} /></Button>
    </div>
    {editing && <RoleStyle role={role} icons={list.icons} onClose={() => setEditing(false)} />}
    </li>
  );
}
