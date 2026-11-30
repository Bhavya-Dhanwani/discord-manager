// Importing modules
import type { Permission } from "../../shared/constants/permissions.constants.js";
import type { GuildConfig } from "../../shared/schemas/guildConfig.schema.js";

// the parts of a member that access decisions depend on
export interface AccessMember {
    id: string;
    isOwner: boolean;
    isAdmin: boolean;
    roleIds: string[];
    topRolePosition: number;
}

/**
 * Whether a member holds a bot permission. Server owner and Discord administrators hold all of
 * them, except the auto moderation bypass which administrators also get.
 */
function hasPermission(member: AccessMember, config: GuildConfig, permission: Permission | `cmd.${string}`) {
    if (member.isOwner || member.isAdmin) return true;
    if ((config.everyone as string[] | undefined)?.includes(permission)) return true;
    return config.permissions.some((grant) =>
        (grant.type === "user" ? grant.targetId === member.id : member.roleIds.includes(grant.targetId))
        // a full bypass counts as holding every permission
        && (grant.allow.includes(permission) || grant.allow.includes("bypass.all")));
}

/**
 * Whether the dashboard gave this to the member by name or by role. Unlike hasPermission, being
 * the owner or an administrator is not enough, so exemptions only apply where someone chose them.
 */
function isGranted(member: Pick<AccessMember, "id" | "roleIds">, config: GuildConfig, permission: Permission) {
    return config.permissions.some((grant) =>
        (grant.type === "user" ? grant.targetId === member.id : member.roleIds.includes(grant.targetId))
        && (grant.allow.includes(permission) || grant.allow.includes("bypass.all")));
}

/**
 * Whether `actor` may punish `target`: never the server owner or themselves, and only members
 * whose highest role is below their own.
 */
function outranks(actor: AccessMember, target: AccessMember) {
    if (target.isOwner || actor.id === target.id) return false;
    return actor.isOwner || actor.topRolePosition > target.topRolePosition;
}

export { hasPermission, isGranted, outranks };
