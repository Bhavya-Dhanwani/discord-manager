// Importing modules
import { Guild } from "discord.js";
import { DANGEROUS_PERMISSIONS } from "./security.rules.js";

// roles that exist, that the bot can hand out, and that carry no staff powers
function safeRoles(guild: Guild, ids: string[]) {
    return ids.filter((id) => {
        const role = guild.roles.cache.get(id);
        return role && role.id !== guild.id && role.editable && !role.managed && !(role.permissions.bitfield & DANGEROUS_PERMISSIONS);
    });
}

export default safeRoles;
