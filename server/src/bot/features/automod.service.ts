// Importing modules
import { Message, PartialMessage } from "discord.js";
import configStore from "../core/config.store.js";
import logEvent from "../core/log.service.js";
import SlidingWindow from "../core/window.js";
import toAccessMember from "../core/member.js";
import { hasPermission } from "../core/access.js";
import findViolation from "./automod.rules.js";
import type ModerationService from "./moderation.service.js";

// enforces the content and spam rules on new and edited messages
class AutomodService {
    private spam = new SlidingWindow();

    constructor(private botId: string, private moderation: ModerationService) {}

    // returns true when the message was removed
    async check(message: Message | PartialMessage, isEdit = false) {
        if (message.partial || !message.inGuild() || message.author.bot || !message.member) return false;
        const config = await configStore.get(this.botId, message.guildId);
        const rules = config.automod;
        if (!rules.enabled) return false;

        const channelIds = [message.channelId, message.channel.isThread() ? message.channel.parentId : null];
        if (channelIds.some((id) => id && rules.exemptChannelIds.includes(id))) return false;
        const member = toAccessMember(message.member);
        if (member.roleIds.some((id) => rules.exemptRoleIds.includes(id))) return false;
        if (hasPermission(member, config, "automod.bypass")) return false;

        const mentions = message.mentions.users.size + message.mentions.roles.size + (message.mentions.everyone ? 100 : 0);
        let violation = findViolation(message.content, mentions, rules);

        if (!violation && !isEdit && rules.spamMessages > 0) {
            const key = `${message.guildId}:${message.author.id}`;
            if (this.spam.hit(key, rules.spamSeconds * 1000) > rules.spamMessages) {
                violation = "sent messages too quickly";
                this.spam.reset(key);
            }
        }
        if (!violation) return false;

        await message.delete().catch(() => {});

        const reason = `Auto moderation: ${violation}`;
        if (rules.action === "delete") {
            await logEvent(this.botId, message.guild, "moderation", `Removed a message from ${message.author.tag}: ${violation}.`);
        } else {
            await this.moderation.run(message.guild, {
                action: rules.action,
                userId: message.author.id,
                minutes: rules.timeoutMinutes,
                reason,
                actorName: "Auto moderation",
            });
        }
        return true;
    }
}

export default AutomodService;
