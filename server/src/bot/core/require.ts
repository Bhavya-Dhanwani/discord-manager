// Importing modules
import { GuildMember } from "discord.js";
import configStore from "./config.store.js";
import toAccessMember from "./member.js";
import { hasPermission } from "./access.js";
import BotError from "./errors.js";
import { BOT_PERMISSIONS, Permission } from "../../shared/constants/permissions.constants.js";

// stops with a clear message when the member was not given this
async function requirePermission(botId: string, member: GuildMember, permission: Permission) {
    if (hasPermission(toAccessMember(member), await configStore.get(botId, member.guild.id), permission)) return;
    throw new BotError(`You need the permission "${BOT_PERMISSIONS[permission]}" to do this.`);
}

export default requirePermission;
