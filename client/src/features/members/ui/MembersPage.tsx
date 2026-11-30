import { useServer } from "@/shared/hooks/useServer";
import { Empty } from "@/shared/ui/Empty";
import { Load } from "@/shared/ui/Load";
import { Page } from "@/shared/ui/Page";
import { SearchInput } from "@/shared/ui/SearchInput";
import { useMembers, useRoleChanges } from "../hooks/useMembers";
import { BulkBar } from "./BulkBar";
import { MemberDrawer } from "./MemberDrawer";
import { MemberRow } from "./MemberRow";

export function MembersPage() {
  const members = useMembers();
  const roles = useRoleChanges();
  const { overview } = useServer();

  return (
    <Page wide title="Members" description="Give roles in one click, or open someone to moderate them.">
      <SearchInput label="Search by name or paste a user ID" value={members.search} onChange={members.setSearch} />
      <Load query={overview}>
        {({ roles: roleList }) => (
          <Load query={members.query}>
            {({ members: list }) => (
              <>
                <BulkBar total={list.length} picked={members.picked} roles={roleList} pending={roles.pending} onPickAll={members.pickAll} onChange={roles.change} />
                <div className="rounded-xl border border-line bg-surface">
                  {list.length === 0 ? <Empty text="No members match." /> : (
                    <ul className="divide-y divide-line">
                      {list.map((member) => (
                        <MemberRow
                          key={member.id}
                          member={member}
                          roles={roleList}
                          picked={members.picked.includes(member.id)}
                          pending={roles.pending}
                          onPick={(on) => members.pick(member.id, on)}
                          onRole={(roleId, give) => roles.change([member.id], roleId, give)}
                          onOpen={() => members.setOpenId(member.id)}
                        />
                      ))}
                    </ul>
                  )}
                </div>
                {members.open && (
                  <MemberDrawer
                    member={members.open}
                    roles={roleList}
                    pending={roles.pending}
                    onRole={(roleId, give) => roles.change([members.open!.id], roleId, give)}
                    onClose={() => members.setOpenId("")}
                  />
                )}
              </>
            )}
          </Load>
        )}
      </Load>
    </Page>
  );
}
