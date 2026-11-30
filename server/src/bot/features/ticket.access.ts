// Importing modules
import { Guild, GuildMember, OverwriteType } from "discord.js";
import toAccessMember from "../core/member.js";
import { hasPermission } from "../core/access.js";
import type { GuildConfig } from "../../shared/schemas/guildConfig.schema.js";
import type { Permission } from "../../shared/constants/permissions.constants.js";

// may see and handle every ticket without claiming it
const canBypass = (member: GuildMember, config: GuildConfig) => hasPermission(toAccessMember(member), config, "tickets.bypass");

// may claim tickets
function isTicketStaff(member: GuildMember, config: GuildConfig) {
    return config.tickets.staffRoleIds.some((id) => member.roles.cache.has(id))
        || hasPermission(toAccessMember(member), config, "tickets.manage")
        || canBypass(member, config);
}

// the one who claimed a ticket, or someone with bypass
const canHandle = (member: GuildMember, config: GuildConfig, assigneeId: string) =>
    member.id === assigneeId || canBypass(member, config);

// roles and members the dashboard granted any of these permissions, that still exist
function grantedTargets(guild: Guild, config: GuildConfig, permissions: Permission[]) {
    return config.permissions
        .filter((grant) => grant.allow.some((item) => item === "bypass.all" || (permissions as string[]).includes(item)))
        .filter((grant) => (grant.type === "user" ? guild.members.cache.has(grant.targetId) : guild.roles.cache.has(grant.targetId)))
        .map((grant) => ({ id: grant.targetId, type: grant.type === "role" ? OverwriteType.Role : OverwriteType.Member }));
}

export { canBypass, isTicketStaff, canHandle, grantedTargets };
