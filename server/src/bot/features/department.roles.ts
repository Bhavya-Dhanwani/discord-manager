// Importing modules
import { GuildMember, PartialGuildMember } from "discord.js";
import configStore from "../core/config.store.js";
import logger from "../../shared/config/logger.config.js";

/**
 * Gives each department's shared role to everyone holding one of its ranks, and takes it back when
 * they lose their last rank. Someone given the shared role by hand keeps it.
 */
async function syncDepartmentRoles(botId: string, member: GuildMember, before?: GuildMember | PartialGuildMember) {
    if (member.user.bot) return;
    const { staff } = await configStore.get(botId, member.guild.id);
    for (const department of staff.departments) {
        const base = member.guild.roles.cache.get(department.baseRoleId);
        if (!base) continue;
        const ranked = (who: GuildMember | PartialGuildMember) => department.roleIds.some((id) => who.roles.cache.has(id));
        const has = member.roles.cache.has(base.id);
        const change = ranked(member) ? (has ? null : "add") : (has && before && ranked(before) ? "remove" : null);
        if (change) await member.roles[change](base.id, `${department.name} department`).catch((error) => logger.warn({ err: error }, "Could not update a department role"));
    }
}

export default syncDepartmentRoles;
