import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Empty } from "@/shared/ui/Empty";
import { Load } from "@/shared/ui/Load";
import { Person } from "@/shared/ui/Person";
import { SearchInput } from "@/shared/ui/SearchInput";
import { useRoleMembers } from "../hooks/useRoleMembers";

export function RoleMembers({ roleId }: { roleId: string }) {
  const members = useRoleMembers(roleId);

  return (
    <Card title="Members with this role" hint="Changes apply immediately.">
      <div className="flex flex-col gap-3">
        <SearchInput label="Add someone by name" value={members.search} onChange={members.setSearch} />
        {members.candidates.length > 0 && (
          <ul className="rounded-lg bg-raised p-1">
            {members.candidates.map((member) => (
              <li key={member.id} className="flex items-center justify-between gap-3 p-2">
                <Person name={member.name} detail={member.tag} avatarUrl={member.avatarUrl} />
                <Button tone="primary" small disabled={members.pending} onClick={() => { members.set(member.id, true); members.setSearch(""); }}>Give role</Button>
              </li>
            ))}
          </ul>
        )}
        <Load query={members.holders}>
          {({ members: list }) => list.length === 0 ? <Empty text="Nobody has this role yet. Search above to add someone." /> : (
            <ul className="divide-y divide-line">
              {list.map((member) => (
                <li key={member.id} className="flex items-center justify-between gap-3 py-2.5">
                  <Person name={member.name} detail={member.tag} avatarUrl={member.avatarUrl} />
                  <Button tone="danger" small disabled={members.pending} onClick={() => members.set(member.id, false)}>Remove</Button>
                </li>
              ))}
            </ul>
          )}
        </Load>
      </div>
    </Card>
  );
}
