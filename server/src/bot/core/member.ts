// Importing modules
import { GuildMember, PermissionFlagsBits } from "discord.js";
import type { AccessMember } from "./access.js";

// converts a Discord member into the shape used by access checks
function toAccessMember(member: GuildMember): AccessMember {
    return {
        id: member.id,
        isOwner: member.guild.ownerId === member.id,
        isAdmin: member.permissions.has(PermissionFlagsBits.Administrator),
        roleIds: [...member.roles.cache.keys()],
        topRolePosition: member.roles.highest.position,
    };
}

export default toAccessMember;
