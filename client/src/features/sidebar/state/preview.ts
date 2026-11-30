import type { SidebarMember, SidebarRole } from "../hooks/useSidebar";

export interface PreviewGroup {
  id: string;
  title: string;
  icon: string;
  members: (SidebarMember & { color: string })[];
}

/**
 * Who would appear where: each member under the first shown role they hold, the rest together at the
 * bottom. A name takes the colour of the highest coloured role. Empty groups are left out.
 */
export function previewGroups(shown: SidebarRole[], roles: SidebarRole[], members: SidebarMember[]): PreviewGroup[] {
  const painted = (member: SidebarMember) => ({
    ...member,
    color: [...shown, ...roles].find((role) => member.roleIds.includes(role.id) && role.color !== "#000000")?.color ?? "",
  });
  const sorted = [...members].sort((a, b) => a.name.localeCompare(b.name));
  const groupOf = (member: SidebarMember) => shown.find((role) => member.roleIds.includes(role.id))?.id ?? "";
  const groups = [...shown.map((role) => ({ id: role.id, title: role.name, icon: role.icon })), { id: "", title: "Everyone else", icon: "" }];
  return groups
    .map((group) => ({ ...group, members: sorted.filter((member) => groupOf(member) === group.id).map(painted) }))
    .filter((group) => group.members.length);
}
