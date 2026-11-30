import { Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/shared/ui/Button";
import { RoleDot } from "@/shared/ui/RoleDot";
import type { SidebarRole, useSidebar } from "../hooks/useSidebar";
import { RoleStyle } from "./RoleStyle";

export function HiddenRole({ role, list }: { role: SidebarRole; list: ReturnType<typeof useSidebar> }) {
  const [editing, setEditing] = useState(false);

  return (
    <li className="flex flex-col gap-2 py-2">
      <div className="flex items-center gap-2">
        <RoleDot color={role.color} />
        <span className="min-w-0 flex-1 truncate">{role.icon} {role.name}{role.changeable ? "" : <span className="text-[13px] text-muted"> · locked</span>}</span>
        <Button small tone="ghost" aria-label={`Edit ${role.name}`} disabled={!role.changeable} onClick={() => setEditing(!editing)}><Pencil size={14} /></Button>
        <Button small disabled={!role.changeable} onClick={() => list.show(role.id)}><Plus size={14} /> Show</Button>
      </div>
      {editing && <RoleStyle role={role} icons={list.icons} onClose={() => setEditing(false)} />}
    </li>
  );
}
