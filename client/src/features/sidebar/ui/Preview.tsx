import { Card } from "@/shared/ui/Card";
import type { useSidebar } from "../hooks/useSidebar";
import { previewGroups } from "../state/preview";

export function Preview({ list }: { list: ReturnType<typeof useSidebar> }) {
  const groups = previewGroups(list.shown, list.roles, list.members);

  return (
    <Card title="Preview" hint="Updates as you arrange. Who is online is not known here, so everyone is listed.">
      <div aria-label="Member list preview" className="max-h-[32rem] overflow-y-auto rounded-lg bg-[#2b2d31] p-3 text-[#949ba4]">
        {groups.map((group) => (
          <div key={group.id} className="mb-3">
            <p className="mb-1 text-[12px] font-semibold">{group.icon} {group.title} — {group.members.length}</p>
            <ul>
              {group.members.map((member) => (
                <li key={member.id} className="flex items-center gap-2.5 py-1">
                  <img src={member.avatarUrl} alt="" className="size-8 rounded-full" />
                  <span className="truncate font-medium" style={{ color: member.color || "#dbdee1" }}>{member.name}</span>
                  {member.bot && <span className="rounded bg-[#5865f2] px-1 text-[10px] font-semibold text-white">APP</span>}
                </li>
              ))}
            </ul>
          </div>
        ))}
        {list.total > list.members.length && <p className="text-[12px]">Showing {list.members.length} of {list.total} members.</p>}
      </div>
    </Card>
  );
}
