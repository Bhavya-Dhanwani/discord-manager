// Importing modules
import { AttachmentBuilder, EmbedBuilder, GuildMember, User } from "discord.js";
import Member from "../../shared/models/member.model.js";
import Case from "../../shared/models/case.model.js";
import Ticket from "../../shared/models/ticket.model.js";
import Staff from "../../shared/models/staff.model.js";
import Submission from "../../shared/models/submission.model.js";
import Team from "../../shared/models/team.model.js";
import configStore from "../core/config.store.js";
import logEvent from "../core/log.service.js";
import BotError from "../core/errors.js";
import dailyClaim from "./daily.rules.js";
import rankCard from "./rank.card.js";
import type XpService from "./xp.service.js";

export type PrivacyFlag = "xpOff" | "hideBoard" | "hideProfile" | "quietLevelUps";

// daily rewards, points, profile cards and each member's privacy choices
class ProfileService {
    constructor(private botId: string, private xp: XpService) {}

    private where(guildId: string, userId: string) {
        return { botId: this.botId, guildId, userId };
    }

    private record(guildId: string, userId: string) {
        return Member.findOneAndUpdate(this.where(guildId, userId), {}, { upsert: true, returnDocument: "after" });
    }

    async daily(member: GuildMember) {
        const { xp } = await configStore.get(this.botId, member.guild.id);
        if (!xp.enabled) throw new BotError("Levels are turned off here.");
        const doc = await this.record(member.guild.id, member.id);
        if (doc.xpOff) throw new BotError("You turned XP off. Use /privacy xp to turn it on.");
        const claim = dailyClaim(doc.dailyDay, doc.streak, xp.dailyXp);
        if (!claim) throw new BotError("You already claimed today's reward. Come back after midnight UTC.");

        // matching on the old day means two simultaneous claims cannot both win
        const { modifiedCount } = await Member.updateOne(
            { _id: doc._id, dailyDay: doc.dailyDay },
            { dailyDay: claim.today, streak: claim.streak },
        );
        if (!modifiedCount) throw new BotError("You already claimed today's reward.");
        await this.xp.grant(member, claim.reward);
        return `Daily reward: **+${claim.reward} XP**. Streak ${claim.streak} day(s), day ${claim.cycleDay} of 7.`;
    }

    async giveXp(actor: GuildMember, target: GuildMember, amount: number) {
        const doc = await this.record(target.guild.id, target.id);
        if (doc.xpOff) throw new BotError("That member turned XP off.");
        if (doc.xp + amount < 0) throw new BotError(`They only have ${doc.xp} XP.`);
        await this.xp.grant(target, amount);
        await logEvent(this.botId, target.guild, "members", `${actor.user.tag} changed ${target.user.tag}'s XP by ${amount}.`);
        return `Changed <@${target.id}>'s XP by ${amount}.`;
    }

    async givePoints(actor: GuildMember, target: GuildMember, amount: number) {
        const doc = await this.record(target.guild.id, target.id);
        const { modifiedCount } = await Member.updateOne({ _id: doc._id, points: { $gte: -amount } }, { $inc: { points: amount } });
        if (!modifiedCount) throw new BotError(`They only have ${doc.points} points.`);
        await logEvent(this.botId, target.guild, "members", `${actor.user.tag} changed ${target.user.tag}'s points by ${amount}.`);
        return `Changed <@${target.id}>'s points by ${amount}.`;
    }

    async points(guildId: string, userId: string) {
        const doc = await Member.findOne(this.where(guildId, userId)).lean();
        const points = doc?.points ?? 0;
        const above = await Member.countDocuments({ botId: this.botId, guildId, points: { $gt: points } });
        return `<@${userId}> has **${points}** points (#${above + 1}).`;
    }

    // the rank card of a member, respecting their privacy choice
    async card(guildId: string, user: User, viewerId: string, isStaff = false) {
        const doc = await Member.findOne(this.where(guildId, user.id)).lean();
        if (doc?.hideProfile && user.id !== viewerId && !isStaff) throw new BotError("That member keeps their profile private.");
        const rank = await this.xp.rank(guildId, user.id);
        const team = await Team.findOne({ botId: this.botId, guildId, memberIds: user.id }).lean();
        const embed = new EmbedBuilder()
            .setColor(0x5b66f4)
            .setImage("attachment://rank.png")
            .addFields(
                { name: "🔥 Streak", value: `${doc?.streak ?? 0} day(s)`, inline: true },
                { name: "💎 Points", value: String(doc?.points ?? 0), inline: true },
                { name: "💬 Messages", value: String(rank.messages), inline: true },
                { name: "🎙️ Voice", value: `${rank.voiceMinutes} min`, inline: true },
                { name: "📅 Account", value: `<t:${Math.floor(user.createdTimestamp / 1000)}:D>`, inline: true },
                ...(team ? [{ name: "🛡️ Team", value: team.name, inline: true }] : []),
            );
        // what they told about themselves
        const answers = (doc?.profile ?? []).slice(0, 5).map((item) => ({ name: item.label ?? "About", value: (item.value ?? "-").slice(0, 700) }));
        if (answers.length) embed.addFields(answers);
        return { embeds: [embed], files: [await rankCard(user, { ...rank, color: doc?.color ?? "" })] };
    }

    async setColor(guildId: string, userId: string, color: string) {
        if (!/^#[0-9a-f]{6}$/i.test(color)) throw new BotError("Use a colour like #3fb67a.");
        await Member.updateOne(this.where(guildId, userId), { color }, { upsert: true });
        return "Card colour saved.";
    }

    async setPrivacy(guildId: string, userId: string, flag: PrivacyFlag, value: boolean) {
        await Member.updateOne(this.where(guildId, userId), { [flag]: value }, { upsert: true });
        return "Saved.";
    }

    async privacy(guildId: string, userId: string) {
        const doc = await this.record(guildId, userId);
        const state = (on: boolean) => (on ? "on" : "off");
        return [
            `Earning XP: ${state(!doc.xpOff)}`,
            `Shown on leaderboard: ${state(!doc.hideBoard)}`,
            `Profile visible to others: ${state(!doc.hideProfile)}`,
            `Level up messages: ${state(!doc.quietLevelUps)}`,
        ].join("\n");
    }

    // everything stored about one member, as a file only they receive
    async exportData(guildId: string, userId: string) {
        const where = this.where(guildId, userId);
        const [profile, cases, tickets, staff, submissions, team] = await Promise.all([
            Member.findOne(where).lean(),
            Case.find(where).select("number type reason createdAt active").lean(),
            Ticket.find(where).select("number subject status rating createdAt").lean(),
            Staff.findOne(where).lean(),
            Submission.find(where).lean(),
            Team.findOne({ botId: this.botId, guildId, memberIds: userId }).select("name description").lean(),
        ]);
        const json = JSON.stringify({ profile, cases, tickets, staff, submissions, team }, null, 2);
        return { content: "Here is your stored data.", files: [new AttachmentBuilder(Buffer.from(json), { name: "my-data.json" })] };
    }

    // removes progression data; moderation and ticket records belong to the server and stay
    async erase(guildId: string, userId: string) {
        await Member.deleteOne(this.where(guildId, userId));
        return "Your XP, points, streak and settings were deleted. Moderation and ticket records are kept by the server.";
    }
}

export default ProfileService;
