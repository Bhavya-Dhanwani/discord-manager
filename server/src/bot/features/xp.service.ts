// Importing modules
import { EmbedBuilder, Guild, GuildMember, Message } from "discord.js";
import Member from "../../shared/models/member.model.js";
import configStore from "../core/config.store.js";
import SlidingWindow from "../core/window.js";
import levelFor from "./xp.rules.js";
import safeRoles from "./safe.roles.js";

export const BOARD_KEYS = ["xp", "messages", "voiceMinutes"] as const;
export type BoardKey = typeof BOARD_KEYS[number];

// awards XP for chatting and voice time
class XpService {
    private cooldown = new SlidingWindow();

    constructor(private botId: string) {}

    async onMessage(message: Message) {
        if (!message.inGuild() || message.author.bot || !message.member) return;
        const { xp } = await configStore.get(this.botId, message.guildId);
        if (!xp.enabled || xp.ignoredChannelIds.includes(message.channelId)) return;

        if (await this.optedOut(message.guildId, message.author.id)) return;

        // every message counts towards activity, XP is limited by the cooldown
        const earns = this.cooldown.hit(`${message.guildId}:${message.author.id}`, xp.cooldownSeconds * 1000) === 1;
        await this.add(message.member, earns ? xp.messageXp : 0, { messages: 1 }, message.channelId);
    }

    // called once a minute; rewards people who are talking with someone
    async tickVoice(guild: Guild) {
        const { xp } = await configStore.get(this.botId, guild.id);
        if (!xp.enabled) return;
        for (const channel of guild.channels.cache.values()) {
            if (!channel.isVoiceBased() || channel.id === guild.afkChannelId) continue;
            const active = channel.members.filter((member) => !member.user.bot && !member.voice.deaf);
            if (active.size < 2) continue;
            for (const member of active.values()) {
                if (!(await this.optedOut(guild.id, member.id))) await this.add(member, xp.voiceXpPerMinute, { voiceMinutes: 1 });
            }
        }
    }

    private optedOut(guildId: string, userId: string) {
        return Member.exists({ botId: this.botId, guildId, userId, xpOff: true });
    }

    // XP from rewards and staff, with the same level up handling as chatting
    grant(member: GuildMember, amount: number) {
        return this.add(member, amount, {});
    }

    private async add(member: GuildMember, amount: number, counters: Record<string, number>, channelId?: string) {
        const { guild } = member;
        const doc = await Member.findOneAndUpdate(
            { botId: this.botId, guildId: guild.id, userId: member.id },
            { $inc: { xp: amount, ...counters }, name: member.displayName },
            { upsert: true, returnDocument: "after" },
        );
        const level = levelFor(doc.xp);
        if (level <= levelFor(doc.xp - amount)) return;

        const { xp } = await configStore.get(this.botId, guild.id);
        const safe = safeRoles(guild, xp.roleRewards.map((reward) => reward.roleId));
        const rewards = xp.roleRewards.filter((reward) => reward.level <= level && safe.includes(reward.roleId) && !member.roles.cache.has(reward.roleId));
        for (const reward of rewards) await member.roles.add(reward.roleId, `Reached level ${level}`).catch(() => {});

        if (doc.quietLevelUps) return;
        const channel = guild.channels.cache.get(xp.announceChannelId || channelId || "");
        if (channel?.isTextBased()) {
            const embed = new EmbedBuilder().setColor(0xf5b942).setTitle("🎉 Level up!")
                .setDescription(`<@${member.id}> reached level **${level}**.`);
            const avatar = member.displayAvatarURL?.();
            if (avatar) embed.setThumbnail(avatar);
            await channel.send({ content: `<@${member.id}>`, embeds: [embed], allowedMentions: { users: [member.id] } }).catch(() => {});
        }
    }

    // top members by XP, messages or voice time
    leaderboard(guildId: string, limit = 10, publicOnly = false, by: BoardKey = "xp") {
        return Member.find({ botId: this.botId, guildId, [by]: { $gt: 0 }, ...(publicOnly && { hideBoard: { $ne: true } }) })
            .sort({ [by]: -1, xp: -1 }).limit(limit).lean();
    }

    // XP, level and position of one member
    async rank(guildId: string, userId: string) {
        const doc = await Member.findOne({ botId: this.botId, guildId, userId }).lean();
        const xp = doc?.xp ?? 0;
        const above = await Member.countDocuments({ botId: this.botId, guildId, xp: { $gt: xp } });
        return { xp, level: levelFor(xp), position: above + 1, messages: doc?.messages ?? 0, voiceMinutes: doc?.voiceMinutes ?? 0 };
    }
}

export default XpService;
