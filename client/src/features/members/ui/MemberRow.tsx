import { Mic, Plus, SlidersHorizontal, Timer } from "lucide-react";
import type { RoleOption } from "@/shared/api/server.api";
import { Button } from "@/shared/ui/Button";
import { Chip } from "@/shared/ui/Chip";
import { Menu } from "@/shared/ui/Menu";
import { Person } from "@/shared/ui/Person";
import type { Member } from "../hooks/useMembers";

interface Props {
  member: Member;
  roles: RoleOption[];
  picked: boolean;
  pending: boolean;
  onPick: (on: boolean) => void;
  onRole: (roleId: string, give: boolean) => void;
  onOpen: () => void;
}

export function MemberRow({ member, roles, picked, pending, onPick, onRole, onOpen }: Props) {
  const held = roles.filter((role) => member.roleIds.includes(role.id));

  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3">
      <input type="checkbox" aria-label={`Select ${member.name}`} className="size-4 accent-accent" checked={picked} onChange={(event) => onPick(event.target.checked)} />
      <div className="flex w-56 min-w-0 flex-1 items-center gap-2 sm:flex-none">
        <Person name={member.name} detail={`${member.tag}${member.bot ? " · bot" : ""}`} avatarUrl={member.avatarUrl} />
        {member.inVoice && <Mic aria-label="In voice" size={14} className="shrink-0 text-ok" />}
        {member.timedOut && <Timer aria-label="Timed out" size={14} className="shrink-0 text-warn" />}
      </div>
      <div className="order-last flex w-full flex-wrap items-center gap-2 sm:order-none sm:w-auto sm:flex-1">
        {held.map((role) => (
          <Chip key={role.id} name={role.name} color={role.color} onRemove={role.assignable ? () => onRole(role.id, false) : undefined} />
        ))}
        <Menu
          label={`Change roles of ${member.name}`}
          disabled={pending}
          trigger={<><Plus size={14} /> Role</>}
          items={roles.filter((role) => role.assignable)}
          selected={member.roleIds}
          onPick={(roleId) => onRole(roleId, !member.roleIds.includes(roleId))}
        />
      </div>
      <Button small onClick={onOpen}><SlidersHorizontal size={14} /> Manage</Button>
    </li>
  );
}
