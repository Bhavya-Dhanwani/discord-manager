// Importing modules
import { AuditLogEvent, Guild, GuildAuditLogsEntry, GuildMember } from "discord.js";
import configStore from "../core/config.store.js";
import logEvent from "../core/log.service.js";
import SlidingWindow from "../core/window.js";
import { DESTRUCTIVE_EVENTS, addsDangerousPermission } from "./security.rules.js";
import type { GuildConfig } from "../../shared/schemas/guildConfig.schema.js";

/**
 * Protects a server against nukes, unwanted bots, raids and throwaway accounts.
 * Discord only lets a bot act on members below its own highest role, so that role must sit
 * at the top of the server's role list.
 */
class SecurityService {
    private actions = new SlidingWindow();
    private joins = new SlidingWindow();

    constructor(private botId: string) {}

    // watches what staff and bots do, and stops anyone doing too much damage too fast
    async onAuditEntry(entry: GuildAuditLogsEntry, guild: Guild) {
        const { security } = await configStore.get(this.botId, guild.id);
        const executorId = entry.executorId;
        if (!security.antiNuke || !executorId) return;
        if (executorId === guild.client.user.id || executorId === guild.ownerId) return;
        if (security.trustedUserIds.includes(executorId)) return;

        // undoing a role edit that hands out takeover permissions
        if (entry.action === AuditLogEvent.RoleUpdate) {
            const change = entry.changes.find((item) => item.key === "permissions");
            const roleId = entry.targetId;
            if (!change || !roleId) return;
            const before = BigInt(String(change.old ?? 0));
            if (!addsDangerousPermission(before, BigInt(String(change.new ?? 0)))) return;
            const reverted = await guild.roles.cache.get(roleId)?.setPermissions(before, "Anti-nuke: reverted dangerous permissions")
                .then(() => true, () => false);
            await logEvent(this.botId, guild, "security",
                `<@${executorId}> added dangerous permissions to a role. ${reverted ? "I reverted it." : "I could not revert it, check my role position."}`);
        }

        const description = DESTRUCTIVE_EVENTS.get(entry.action)
            ?? (entry.action === AuditLogEvent.RoleUpdate ? "edited role permissions" : null);
        if (!description) return;

        const key = `${guild.id}:${executorId}`;
        const count = this.actions.hit(key, security.nukeSeconds * 1000);
        if (count <= security.nukeLimit) return;

        this.actions.reset(key);
        const result = await this.punish(guild, executorId, security.punishment);
        const message = `Anti-nuke: <@${executorId}> ${description} (${count} risky actions in ${security.nukeSeconds}s). ${result}`;
        await logEvent(this.botId, guild, "security", message);
        const owner = await guild.fetchOwner().catch(() => null);
        await owner?.send(`**${guild.name}** · ${message}`).catch(() => {});
    }

    // removes the attacker's power; bots are always banned because their own role cannot be removed
    private async punish(guild: Guild, userId: string, punishment: GuildConfig["security"]["punishment"]) {
        const reason = "Anti-nuke protection";
        try {
            const member = await guild.members.fetch(userId).catch(() => null);
            if (!member || member.user.bot || punishment === "ban") {
                await guild.bans.create(userId, { reason });
                return "They were banned.";
            }
            if (punishment === "kick") {
                await member.kick(reason);
                return "They were kicked.";
            }
            await member.roles.set(member.roles.cache.filter((role) => role.managed), reason);
            return "All their roles were removed.";
        } catch {
            return "I COULD NOT stop them. Move my role to the top of the role list.";
        }
    }

    // screens a joining account; returns false when it was removed
    async onMemberJoin(member: GuildMember) {
        const { security } = await configStore.get(this.botId, member.guild.id);
        const remove = async (why: string) => {
            const removed = await member.kick(why).then(() => true, () => false);
            await logEvent(this.botId, member.guild, "security",
                `${removed ? "Removed" : "Could not remove"} ${member.user.tag}: ${why}.`);
            return !removed;
        };

        if (member.user.bot) {
            if (security.antiBot && member.id !== member.client.user.id && !security.allowedBotIds.includes(member.id)) {
                return remove("bot is not on the allowed list");
            }
            return true;
        }

        const ageDays = (Date.now() - member.user.createdTimestamp) / 86_400_000;
        if (ageDays < security.minAccountAgeDays) {
            return remove(`account is younger than ${security.minAccountAgeDays} days`);
        }

        if (security.raidMode) return remove("raid mode is on");

        if (security.antiRaid
            && this.joins.hit(member.guild.id, security.raidSeconds * 1000) > security.raidJoins) {
            return remove("too many people joined at once (anti-raid)");
        }

        return true;
    }
}

export default SecurityService;
