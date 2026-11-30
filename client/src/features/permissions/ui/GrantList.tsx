import { Plus, User } from "lucide-react";
import type { RoleOption } from "@/shared/api/server.api";
import { useMemberNames } from "@/shared/hooks/useMemberNames";
import { MemberPicker } from "@/shared/ui/MemberPicker";
import { Menu } from "@/shared/ui/Menu";
import { RoleDot } from "@/shared/ui/RoleDot";
import type { usePermissions } from "../hooks/usePermissions";

interface Props {
  form: ReturnType<typeof usePermissions>;
  roles: RoleOption[];
}

export function GrantList({ form, roles }: Props) {
  const nameOf = useMemberNames(form.grants.filter((grant) => grant.type === "user").map((grant) => grant.targetId));

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-3">
      <Menu label="Add a role" trigger={<><Plus size={14} /> Add a role</>} items={roles.filter((role) => !form.grants.some((grant) => grant.targetId === role.id))} onPick={form.addRole} />
      <ul className="flex flex-col gap-0.5">
        {form.grants.map((grant) => {
          const role = roles.find((item) => item.id === grant.targetId);
          const active = form.selected?.targetId === grant.targetId;
          return (
            <li key={grant.targetId}>
              <button type="button" aria-current={active} onClick={() => form.setSelectedId(grant.targetId)} className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left ${active ? "bg-accent/15 text-accent-text" : "hover:bg-hover"}`}>
                {grant.type === "user" ? <User aria-hidden size={14} /> : <RoleDot color={role?.color} />}
                <span className="min-w-0 flex-1 truncate font-medium">{grant.type === "user" ? nameOf(grant.targetId) : role?.name ?? "Deleted role"}</span>
                <span className="text-[12px] text-muted">{grant.allow.length}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="border-t border-line pt-3">
        <MemberPicker label="Add a member by name" onPick={form.addUser} />
      </div>
    </div>
  );
}
