// Importing modules
import { hasPermission, AccessMember } from "../core/access.js";
import type { GuildConfig } from "../../shared/schemas/guildConfig.schema.js";
import { POWERFUL_STEPS } from "../../shared/constants/commands.constants.js";

type CustomCommand = GuildConfig["commands"]["list"][number];

// a message to oneself is the only step that is safe to leave open to everyone
const isPowerful = (command: CustomCommand) => command.steps.some((step) => (POWERFUL_STEPS as readonly string[]).includes(step.type));

/**
 * Who may run a server's own command. Naming roles or members, or granting its permission on the
 * Bot permissions page, limits it to them. With nobody named it is open to everyone only while it
 * acts on the person using it and does nothing staff-like; otherwise it is for administrators.
 */
function mayUse(command: CustomCommand, member: AccessMember, config: GuildConfig) {
    const permission = `cmd.${command.name}` as const;
    if (hasPermission(member, config, permission)) return true;
    if (command.allowedUserIds.includes(member.id) || command.allowedRoleIds.some((id) => member.roleIds.includes(id))) return true;
    const limited = command.allowedUserIds.length || command.allowedRoleIds.length
        || config.permissions.some((grant) => grant.allow.includes(permission));
    return !limited && command.target === "self" && !isPowerful(command) && hasPermission(member, config, "general.info");
}

export { isPowerful, mayUse };
