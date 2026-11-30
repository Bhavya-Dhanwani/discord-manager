// Importing modules
import { GuildMember, Message, PartialGuildMember, PartialMessage, VoiceState } from "discord.js";
import configStore from "../core/config.store.js";
import logEvent, { who } from "../core/log.service.js";
import toAccessMember from "../core/member.js";
import { isGranted } from "../core/access.js";

const stamp = (time: number) => `<t:${Math.floor(time / 1000)}:R>`;

/**
 * Logs of joins and leaves, and the optional ones of voice movement and of edited or deleted
 * messages. Members given a log exemption in the dashboard leave no voice or message entry.
 */
class ActivityService {
    constructor(private botId: string) {}

    async onJoin(member: GuildMember) {
        await logEvent(this.botId, member.guild, "members", {
            title: "User joined", tone: "added", user: member.user,
            fields: [["User", who(member.user)], ["ID", `\`${member.id}\``], ["Created", stamp(member.user.createdTimestamp)], ["Members", member.guild.memberCount]],
        });
    }

    async onLeave(member: GuildMember | PartialGuildMember) {
        const roles = [...member.roles.cache.keys()].filter((id) => id !== member.guild.id).map((id) => `<@&${id}>`);
        await logEvent(this.botId, member.guild, "members", {
            title: "User left", tone: "removed", user: member.user,
            fields: [
                ["User", who(member.user)], ["ID", `\`${member.id}\``],
                ...(member.joinedTimestamp ? [["Joined", stamp(member.joinedTimestamp)] as [string, string]] : []),
                ...(roles.length ? [["Roles", roles.join(", ").slice(0, 900)] as [string, string]] : []),
                ["Members", member.guild.memberCount],
            ],
        });
    }

    async onVoice(before: VoiceState, after: VoiceState) {
        const member = after.member;
        if (!member || member.user.bot || before.channelId === after.channelId) return;
        const config = await configStore.get(this.botId, after.guild.id);
        if (!config.general.logVoice || isGranted(toAccessMember(member), config, "logs.hidevoice")) return;
        // how full a channel is now, out of its limit
        const users = (id: string) => {
            const channel = after.guild.channels.cache.get(id);
            return channel?.isVoiceBased() ? `${channel.members.size}/${channel.userLimit || "∞"}` : "?";
        };
        const [from, to] = [before.channelId, after.channelId];
        await logEvent(this.botId, after.guild, "voice", {
            title: !from ? "User joined channel" : !to ? "User left channel" : "User switched channel",
            tone: !from ? "added" : !to ? "removed" : "moved",
            user: member.user,
            fields: [
                ["User", who(member.user)], ["Channel", `<#${to ?? from}>`], ["Users", users((to ?? from)!)],
                ...(from && to ? [["Previous channel", `<#${from}>`], ["Previous users", users(from)]] as [string, string][] : []),
            ],
        });
    }

    // whether a change to this message belongs in the log
    private async watched(message: Message | PartialMessage) {
        // a message the bot never saw has nothing to show
        if (!message.inGuild() || message.partial || !message.member || message.author.bot) return false;
        const config = await configStore.get(this.botId, message.guildId);
        if (!config.general.logMessages || message.channelId === config.general.logChannelId) return false;
        // private threads, such as tickets, stay private
        if (message.channel.isThread() && message.channel.parentId === config.tickets.channelId) return false;
        return !isGranted(toAccessMember(message.member), config, "logs.hidechat");
    }

    private about(message: Message<true>): [string, string][] {
        return [
            ["Channel", `<#${message.channelId}>`],
            ["Message ID", `[${message.id}](${message.url})`],
            ["Message author", who(message.author)],
            ["Message created", stamp(message.createdTimestamp)],
        ];
    }

    async onDelete(message: Message | PartialMessage) {
        if (!(await this.watched(message))) return;
        const full = message as Message<true>;
        const files = [...full.attachments.values()].map((file) => file.name).join(", ");
        await logEvent(this.botId, full.guild, "messages", {
            title: "Message deleted", tone: "removed", user: full.author,
            fields: this.about(full),
            sections: [["Message", full.content], ...(files ? [["Files", files] as [string, string]] : [])],
        });
    }

    async onEdit(before: Message | PartialMessage, after: Message | PartialMessage) {
        // link previews also raise edits
        if (before.partial || before.content === after.content || !(await this.watched(after))) return;
        const full = after as Message<true>;
        await logEvent(this.botId, full.guild, "messages", {
            title: "Message edited", tone: "changed", user: full.author,
            fields: this.about(full),
            sections: [["Before", before.content ?? ""], ["After", full.content]],
        });
    }
}

export default ActivityService;
