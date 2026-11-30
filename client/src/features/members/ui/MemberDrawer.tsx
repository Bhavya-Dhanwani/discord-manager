import type { RoleOption } from "@/shared/api/server.api";
import { Drawer } from "@/shared/ui/Drawer";
import { Person } from "@/shared/ui/Person";
import { RoleDot } from "@/shared/ui/RoleDot";
import { Switch } from "@/shared/ui/Switch";
import { formatDate } from "@/shared/utils/format";
import type { Member } from "../hooks/useMembers";
import { MemberActions } from "./MemberActions";

interface Props {
  member: Member;
  roles: RoleOption[];
  pending: boolean;
  onRole: (roleId: string, give: boolean) => void;
  onClose: () => void;
}

export function MemberDrawer({ member, roles, pending, onRole, onClose }: Props) {
  return (
    <Drawer title={<Person name={member.name} detail={`${member.tag} · account from ${formatDate(member.createdAt)}`} avatarUrl={member.avatarUrl} />} onClose={onClose}>
      <MemberActions member={member} />
      <section>
        <h3 className="mb-1 font-semibold">Roles</h3>
        <ul className="divide-y divide-line">
          {roles.map((role) => (
            <li key={role.id} className="flex items-center justify-between gap-3 py-2.5">
              <span className="flex min-w-0 items-center gap-2.5">
                <RoleDot color={role.color} />
                <span className="truncate">{role.name}</span>
                {!role.assignable && <span className="text-[12px] text-muted">locked</span>}
              </span>
              <Switch label={role.name} checked={member.roleIds.includes(role.id)} disabled={!role.assignable || pending} onChange={(give) => onRole(role.id, give)} />
            </li>
          ))}
        </ul>
      </section>
    </Drawer>
  );
}
