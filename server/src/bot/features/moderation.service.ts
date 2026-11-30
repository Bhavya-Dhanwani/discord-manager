// Importing modules
import { Guild, GuildMember } from "discord.js";
import Case from "../../shared/models/case.model.js";
import configStore from "../core/config.store.js";
import logEvent, { who } from "../core/log.service.js";
import BotError from "../core/errors.js";
import toAccessMember from "../core/member.js";
import { outranks } from "../core/access.js";
import SlidingWindow from "../core/window.js";
import type QuarantineService from "./quarantine.service.js";

export const MOD_ACTIONS = [
    "warn", "ban", "unban", "kick", "timeout", "untimeout",
    "mute", "unmute", "deafen", "undeafen", "disconnect", "softban", "quarantine", "unquarantine",
] as const;
export type ModAction = typeof MOD_ACTIONS[number];

export interface ModRequest {
    action: ModAction;
    userId: string;
    reason?: string;
    minutes?: number;
    deleteDays?: number;
    // the moderator in Discord; omitted for the dashboard owner and for automatic actions
    actor?: GuildMember;
    // shown in logs when there is no actor
    actorName?: string;
}

const PAST_TENSE: Record<ModAction, string> = {
    warn: "warned", ban: "banned", unban: "unbanned", kick: "kicked", timeout: "timed out",
    untimeout: "removed the timeout of", mute: "server muted", unmute: "unmuted",
    deafen: "server deafened", undeafen: "undeafened", disconnect: "disconnected",
    softban: "softbanned", quarantine: "quarantined", unquarantine: "released from quarantine",
};

/**
 * Every moderation action goes through here, whether it comes from a command, auto moderation
 * or the dashboard, so permission checks, case history and logs cannot drift apart.
 */
class ModerationService {
    private destructive = new SlidingWindow();

    constructor(private botId: string, private quarantine: QuarantineService) {}

    async run(guild: Guild, request: ModRequest) {
        const { action, userId, actor, minutes = 10 } = request;
        const reason = request.reason?.slice(0, 400) || "No reason given";
        const actorName = actor?.user.tag ?? request.actorName ?? "Dashboard";
        const config = await configStore.get(this.botId, guild.id);
        const target = await guild.members.fetch(userId).catch(() => null);

        if (userId === guild.client.user.id) throw new BotError("I cannot do that to myself.");
        if (!target && !["ban", "unban", "softban"].includes(action)) throw new BotError("That user is not in this server.");
        if (actor && target && !outranks(toAccessMember(actor), toAccessMember(target))) {
            throw new BotError("You can only do this to members below your highest role.");
        }
        if (["mute", "unmute", "deafen", "undeafen", "disconnect"].includes(action) && !target?.voice.channelId) {
            throw new BotError("That member is not in a voice channel.");
        }

        // a compromised moderator must not be able to mass-remove members through the bot
        const { security } = config;
        if (actor && security.antiNuke && ["ban", "kick", "softban", "quarantine"].includes(action) && actor.id !== guild.ownerId
            && !security.trustedUserIds.includes(actor.id)) {
            const count = this.destructive.hit(`${guild.id}:${actor.id}`, security.nukeSeconds * 1000);
            if (count > security.nukeLimit) {
                await logEvent(this.botId, guild, "security", `Blocked ${actorName} from acting on too many members at once (${action}).`);
                throw new BotError("Anti-nuke limit reached. Wait before acting on more members.");
            }
        }

        const audit = `${actorName}: ${reason}`.slice(0, 500);
        const name = target?.user.tag ?? userId;

        // telling the member first, since a banned member can no longer receive messages from the bot
        if (target && ["warn", "ban", "kick", "timeout", "softban", "quarantine"].includes(action)) {
            await target.send(`You were ${PAST_TENSE[action]} in **${guild.name}**. Reason: ${reason}`).catch(() => {});
        }

        let roleIds: string[] = [];
        let viewIds: string[] = [];
        switch (action) {
            case "warn": break;
            case "ban": await guild.bans.create(userId, { reason: audit, deleteMessageSeconds: (request.deleteDays ?? 0) * 86400 }); break;
            case "unban": await guild.bans.remove(userId, audit); break;
            case "kick": await target!.kick(audit); break;
            case "timeout": await target!.timeout(minutes * 60_000, audit); break;
            case "untimeout": await target!.timeout(null, audit); break;
            case "mute": await target!.voice.setMute(true, audit); break;
            case "unmute": await target!.voice.setMute(false, audit); break;
            case "deafen": await target!.voice.setDeaf(true, audit); break;
            case "undeafen": await target!.voice.setDeaf(false, audit); break;
            case "disconnect": await target!.voice.disconnect(audit); break;
            // banning and lifting it at once removes their recent messages but lets them rejoin
            case "softban":
                await guild.bans.create(userId, { reason: audit, deleteMessageSeconds: (request.deleteDays ?? 1) * 86400 });
                await guild.bans.remove(userId, audit);
                break;
            case "quarantine": ({ roleIds, viewIds } = await this.quarantine.apply(target!, audit)); break;
            case "unquarantine": await this.quarantine.release(target!, actor, audit); break;
        }

        const record = await Case.create({
            botId: this.botId,
            guildId: guild.id,
            number: await configStore.next(this.botId, guild.id, "caseSeq"),
            type: action,
            userId,
            userName: name,
            moderatorName: actorName,
            reason,
            roleIds,
            viewIds,
        });
        await logEvent(this.botId, guild, "moderation", {
            title: `Member ${PAST_TENSE[action]}`,
            tone: ["unban", "untimeout", "unmute", "undeafen", "unquarantine"].includes(action) ? "added" : "removed",
            user: target?.user,
            by: actor?.user,
            fields: [["User", target ? who(target.user) : who({ id: userId })], ["Moderator", actorName], ["Reason", reason], ["Case", `#${record.number}`]],
        });

        let summary = `Done: ${PAST_TENSE[action]} ${name} (case #${record.number}).`;
        if (action === "warn") summary += await this.escalate(guild, userId);
        return summary;
    }

    // applies the automatic punishment for reaching a number of active warnings
    private async escalate(guild: Guild, userId: string) {
        const { warnRules } = await configStore.get(this.botId, guild.id);
        const count = await Case.countDocuments({ botId: this.botId, guildId: guild.id, userId, type: "warn", active: true });
        const action = count === warnRules.banAt ? "ban"
            : count === warnRules.kickAt ? "kick"
            : count === warnRules.timeoutAt ? "timeout" : null;
        if (!action) return ` They now have ${count} warning(s).`;

        try {
            await this.run(guild, { action, userId, minutes: warnRules.timeoutMinutes, reason: `Reached ${count} warnings`, actorName: "Warning rules" });
            return ` They reached ${count} warnings, so they were ${PAST_TENSE[action]}.`;
        } catch (error) {
            return ` They reached ${count} warnings but I could not ${action} them: ${(error as Error).message}`;
        }
    }

    // removes one warning, or all warnings of a member
    async clearWarnings(guild: Guild, filter: { number?: number; userId?: string }, actorName: string) {
        if (filter.number === undefined && !filter.userId) throw new BotError("Nothing to remove.");
        const { modifiedCount } = await Case.updateMany(
            { botId: this.botId, guildId: guild.id, type: "warn", active: true, ...filter },
            { active: false },
        );
        if (!modifiedCount) throw new BotError("No active warning found.");
        await logEvent(this.botId, guild, "moderation", `${actorName} removed ${modifiedCount} warning(s).`);
        return modifiedCount;
    }
}

export default ModerationService;
