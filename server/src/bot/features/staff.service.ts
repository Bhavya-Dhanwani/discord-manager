// Importing modules
import {
    ActionRowBuilder, AttachmentBuilder, ButtonBuilder, ButtonInteraction, ButtonStyle, Client, Guild, GuildMember,
} from "discord.js";
import Staff from "../../shared/models/staff.model.js";
import Submission from "../../shared/models/submission.model.js";
import Case from "../../shared/models/case.model.js";
import Ticket from "../../shared/models/ticket.model.js";
import configStore from "../core/config.store.js";
import logEvent from "../core/log.service.js";
import BotError from "../core/errors.js";
import toAccessMember from "../core/member.js";
import { hasPermission, outranks } from "../core/access.js";
import { postWorklog, staffCard } from "./worklog.js";
import type { GuildConfig } from "../../shared/schemas/guildConfig.schema.js";

type Department = GuildConfig["staff"]["departments"][number];

/**
 * Staff departments with ranked roles, points, strikes and reviewed work.
 * Nobody can manage themselves, anyone above them, or hand out a role above their own.
 */
class StaffService {
    constructor(private botId: string) {}

    private where(guildId: string, userId: string) {
        return { botId: this.botId, guildId, userId };
    }

    private async settings(guildId: string) {
        return (await configStore.get(this.botId, guildId)).staff;
    }

    private async department(guildId: string, name: string): Promise<Department> {
        const { departments } = await this.settings(guildId);
        const found = departments.find((item) => item.name.toLowerCase() === name.trim().toLowerCase());
        if (!found) throw new BotError(departments.length ? `Departments: ${departments.map((item) => item.name).join(", ")}` : "No departments are set up yet. Add them in the dashboard.");
        return found;
    }

    private async record(guildId: string, userId: string) {
        const doc = await Staff.findOne(this.where(guildId, userId));
        if (!doc) throw new BotError("That member is not on the staff team.");
        return doc;
    }

    private guard(actor: GuildMember, target: GuildMember) {
        if (target.user.bot) throw new BotError("Bots cannot be staff.");
        if (actor.id === actor.guild.ownerId) return;
        if (!outranks(toAccessMember(actor), toAccessMember(target))) throw new BotError("You can only manage staff below you.");
    }

    // the owner and administrators may act on anyone; other staff only on lower ranks of their department
    private async requireSenior(actor: GuildMember, userId: string) {
        const config = await configStore.get(this.botId, actor.guild.id);
        if (hasPermission(toAccessMember(actor), config, "bypass.all")) return;
        const [mine, theirs] = await Promise.all([actor.id, userId].map((id) => Staff.findOne(this.where(actor.guild.id, id)).lean()));
        if (!mine || !theirs || mine.department !== theirs.department || mine.rank <= theirs.rank) {
            throw new BotError("You cannot review them. Only a higher rank in their department, or the server owner, can.");
        }
    }

    // the worklog post of a staff member is named after their rank role
    private async postName(guild: Guild, departmentName: string, rank: number) {
        const { departments } = await this.settings(guild.id);
        const roleId = departments.find((item) => item.name === departmentName)?.roleIds[rank];
        return guild.roles.cache.get(roleId ?? "")?.name ?? departmentName;
    }

    // swaps rank roles after checking the actor may hand out the new one
    private async setRankRole(actor: GuildMember, target: GuildMember, oldId: string | undefined, newId: string | undefined) {
        const { guild } = target;
        for (const roleId of [oldId, newId]) {
            const role = roleId ? guild.roles.cache.get(roleId) : undefined;
            if (!roleId) continue;
            if (!role) throw new BotError("A rank role no longer exists. Fix the department in the dashboard.");
            if (!role.editable) throw new BotError(`Move my role above ${role.name}.`);
            if (actor.id !== guild.ownerId && role.position >= actor.roles.highest.position) {
                throw new BotError("You can only hand out roles below your own.");
            }
        }
        if (newId) await target.roles.add(newId, `Staff change by ${actor.user.tag}`);
        if (oldId && oldId !== newId) await target.roles.remove(oldId, `Staff change by ${actor.user.tag}`);
    }

    // every staff action goes to the activity log and to the "Logs" post of the worklog
    private async log(member: GuildMember, message: string, title: string, department: string, lines: [string, string | number][], note?: [string, string]) {
        await logEvent(this.botId, member.guild, "members", message);
        await postWorklog(this.botId, member.guild, "Logs", {
            embeds: [staffCard(title, department, [["👤 Staff member", `<@${member.id}>`], ...lines], note)], allowedMentions: { parse: [] },
        });
    }

    async add(actor: GuildMember, target: GuildMember, departmentName: string) {
        this.guard(actor, target);
        const department = await this.department(actor.guild.id, departmentName);
        if (await Staff.exists(this.where(actor.guild.id, target.id))) throw new BotError("They are already staff. Use /staff transfer.");
        await this.setRankRole(actor, target, undefined, department.roleIds[0]);
        await Staff.create({ ...this.where(actor.guild.id, target.id), name: target.user.tag, department: department.name });
        await this.log(target, `${actor.user.tag} added ${target.user.tag} to ${department.name}.`, "➕ Staff member added", department.name, [["🛡️ Handled by", `<@${actor.id}>`]]);
        return `<@${target.id}> joined ${department.name}.`;
    }

    // moves one rank up or down; demoting from the first rank removes them from staff
    async step(actor: GuildMember, target: GuildMember, direction: 1 | -1) {
        this.guard(actor, target);
        const doc = await this.record(actor.guild.id, target.id);
        const department = await this.department(actor.guild.id, doc.department);
        const next = doc.rank + direction;
        if (next >= department.roleIds.length) throw new BotError("They already hold the highest rank.");

        await this.setRankRole(actor, target, department.roleIds[doc.rank], next < 0 ? undefined : department.roleIds[next]);
        if (next < 0) await doc.deleteOne();
        else await Staff.updateOne({ _id: doc._id }, { rank: next });

        const verb = next < 0 ? "removed from staff" : direction > 0 ? "promoted" : "demoted";
        await this.log(target, `${actor.user.tag}: ${target.user.tag} was ${verb} (${department.name}).`, `${direction > 0 ? "⬆️" : "⬇️"} Staff member ${verb}`, department.name,
            [["🛡️ Handled by", `<@${actor.id}>`], ...(next < 0 ? [] : [["🎖️ Rank", next + 1] as [string, number]])]);
        return next < 0 ? `<@${target.id}> was removed from staff.` : `<@${target.id}> was ${verb} to rank ${next + 1} in ${department.name}.`;
    }

    async transfer(actor: GuildMember, target: GuildMember, departmentName: string) {
        this.guard(actor, target);
        const doc = await this.record(actor.guild.id, target.id);
        const to = await this.department(actor.guild.id, departmentName);
        if (to.name === doc.department) throw new BotError("They are already in that department.");
        const { departments } = await this.settings(actor.guild.id);
        const from = departments.find((item) => item.name === doc.department);
        await this.setRankRole(actor, target, from?.roleIds[doc.rank], to.roleIds[0]);
        await Staff.updateOne({ _id: doc._id }, { department: to.name, rank: 0 });
        await this.log(target, `${actor.user.tag} moved ${target.user.tag} to ${to.name}.`, "🔁 Staff member moved", to.name, [["🛡️ Handled by", `<@${actor.id}>`], ["From", doc.department]]);
        return `<@${target.id}> moved to ${to.name}.`;
    }

    async points(actor: GuildMember, target: GuildMember, amount: number) {
        this.guard(actor, target);
        await this.requireSenior(actor, target.id);
        return this.award(actor, target, amount);
    }

    private async award(actor: GuildMember, target: GuildMember, amount: number) {
        const doc = await this.record(actor.guild.id, target.id);
        await Staff.updateOne({ _id: doc._id }, { $inc: { points: amount } });
        await this.log(target, `${actor.user.tag} changed ${target.user.tag}'s staff points by ${amount}.`, "🌟 Staff points changed", doc.department, [["🛡️ Handled by", `<@${actor.id}>`], ["🌟 Change", `${amount > 0 ? "+" : ""}${amount} pts`], ["Total", `${doc.points + amount} pts`]]);
        return `<@${target.id}> now has ${doc.points + amount} staff points.`;
    }

    async strike(actor: GuildMember, target: GuildMember, reason: string) {
        this.guard(actor, target);
        const doc = await this.record(actor.guild.id, target.id);
        await Staff.updateOne({ _id: doc._id }, { $push: { strikes: { reason, by: actor.user.tag } } });
        await target.send(`You received a staff strike in **${target.guild.name}**: ${reason}`).catch(() => {});
        await this.log(target, `${actor.user.tag} gave ${target.user.tag} a staff strike: ${reason}`, `⚠️ Staff strike issued (#${doc.strikes.length + 1})`, doc.department, [["🛡️ Handled by", `<@${actor.id}>`], ["⚠️ Active strikes", doc.strikes.length + 1]], ["Reason", reason]);
        return `Strike ${doc.strikes.length + 1} recorded for <@${target.id}>.`;
    }

    async strikes(guildId: string, userId: string) {
        const doc = await this.record(guildId, userId);
        if (!doc.strikes.length) return "No active strikes.";
        return doc.strikes.map((item, index) => `**${index + 1}.** ${item.reason} (by ${item.by})`).join("\n").slice(0, 2000);
    }

    async removeStrike(actor: GuildMember, target: GuildMember, number: number) {
        this.guard(actor, target);
        const doc = await this.record(actor.guild.id, target.id);
        if (number > doc.strikes.length) throw new BotError("No strike has that number.");
        const [removed] = doc.strikes.splice(number - 1, 1);
        await doc.save();
        await this.log(target, `${actor.user.tag} pardoned a staff strike of ${target.user.tag}.`, "⚠️ Staff strike removed", doc.department, [["🛡️ Handled by", `<@${actor.id}>`], ["⚠️ Remaining strikes", doc.strikes.length]], ["Pardoned reason", removed.reason ?? ""]);
        return "Strike removed.";
    }

    async profile(guildId: string, userId: string) {
        const doc = await this.record(guildId, userId);
        const [tickets, actions] = await Promise.all([
            Ticket.countDocuments({ botId: this.botId, guildId, assigneeId: userId }),
            Case.countDocuments({ botId: this.botId, guildId, moderatorName: doc.name }),
        ]);
        return `<@${userId}> · ${doc.department}, rank ${doc.rank + 1}\nPoints ${doc.points} · strikes ${doc.strikes.length} · tickets assigned ${tickets} · moderation actions ${actions}`;
    }

    async leaderboard(guildId: string) {
        const top = await Staff.find({ botId: this.botId, guildId }).sort({ points: -1 }).limit(15).lean();
        return top.map((item, index) => `**${index + 1}.** <@${item.userId}> · ${item.points} points · ${item.department}`).join("\n") || "No staff yet.";
    }

    async systems(guildId: string) {
        const { departments } = await this.settings(guildId);
        return departments.map((item) => `**${item.name}**: ${item.roleIds.map((id) => `<@&${id}>`).join(" → ")}`).join("\n").slice(0, 2000) || "No departments are set up yet.";
    }

    // a full written record of one staff member
    async report(guildId: string, userId: string) {
        const doc = await this.record(guildId, userId);
        const submissions = await Submission.find(this.where(guildId, userId)).sort({ createdAt: -1 }).limit(200).lean();
        const lines = [
            `Staff report: ${doc.name}`,
            await this.profile(guildId, userId),
            "",
            "Strikes:",
            ...doc.strikes.map((item) => `- ${item.at?.toISOString().slice(0, 10)} ${item.reason} (by ${item.by})`),
            "",
            "Submissions:",
            ...submissions.map((item) => `- ${item.createdAt.toISOString().slice(0, 10)} ${item.kind} [${item.status}] ${item.text}`),
        ];
        return { content: "Report attached.", files: [new AttachmentBuilder(Buffer.from(lines.join("\n")), { name: `staff-${userId}.txt` })] };
    }

    // sends work or a promotion request to be reviewed: into the department's worklog post if there is one
    async submit(member: GuildMember, kind: "work" | "promotion", text = "", proof = "") {
        const { guild } = member;
        const doc = await this.record(guild.id, member.id);
        const settings = await this.settings(guild.id);
        const channel = guild.channels.cache.get(settings.reviewChannelId);
        const nowhere = "Run server setup to make the worklog forum, or set a review channel in the dashboard.";
        if (!guild.channels.cache.has(settings.workForumId) && !channel?.isTextBased()) throw new BotError(nowhere);

        const pending = await Submission.countDocuments({ ...this.where(guild.id, member.id), status: "pending", kind });
        if (pending >= (kind === "work" ? 3 : 1)) throw new BotError("Wait for your earlier request to be reviewed.");
        if (kind === "promotion") {
            const department = await this.department(guild.id, doc.department);
            const needed = department.pointsPerRank * (doc.rank + 1);
            if (doc.rank + 1 >= department.roleIds.length) throw new BotError("You already hold the highest rank.");
            if (doc.points < needed) throw new BotError(`You need ${needed} points and have ${doc.points}.`);
        }

        const item = await Submission.create({ ...this.where(guild.id, member.id), kind, text: proof ? `${text}\nProof: ${proof}` : text });
        const message = {
            embeds: [staffCard(kind === "work" ? "📋 Work submitted" : "⬆️ Promotion requested", doc.department,
                [["👤 Staff member", `<@${member.id}>`], ["⏳ Status", "Waiting for review"], ...(proof ? [["🔗 Proof", proof] as [string, string]] : [])],
                ["Work", text], 0x5b66f4)],
            components: [new ActionRowBuilder<ButtonBuilder>().addComponents(
                new ButtonBuilder().setCustomId(`staff:approve:${item.id}`).setLabel("Approve").setStyle(ButtonStyle.Success),
                new ButtonBuilder().setCustomId(`staff:reject:${item.id}`).setLabel("Reject").setStyle(ButtonStyle.Danger),
            )],
            allowedMentions: { parse: [] },
        };
        if (await postWorklog(this.botId, guild, await this.postName(guild, doc.department, doc.rank), message)) return "Sent for review.";
        if (!channel?.isTextBased()) {
            // nobody could see it, so it must not count as waiting
            await item.deleteOne();
            throw new BotError(`I could not post it. ${nowhere}`);
        }
        await channel.send(message);
        return "Sent for review.";
    }

    // approves or rejects one request, rewards it and writes the outcome to the worklog
    private async decide(reviewer: GuildMember, id: string, status: "approved" | "rejected", points?: number, feedback = "") {
        const config = await configStore.get(this.botId, reviewer.guild.id);
        if (!hasPermission(toAccessMember(reviewer), config, "staff.review")) throw new BotError("You cannot review staff requests.");

        // claiming the request first so two reviewers cannot both reward it
        const item = await Submission.findOne({ _id: id, botId: this.botId, guildId: reviewer.guild.id });
        if (!item) throw new BotError("That request no longer exists.");
        if (item.userId === reviewer.id && reviewer.id !== reviewer.guild.ownerId) throw new BotError("You cannot review your own request.");
        await this.requireSenior(reviewer, item.userId);
        if (item.kind === "promotion" && !hasPermission(toAccessMember(reviewer), config, "staff.manage")) throw new BotError("Promotions are approved by staff managers.");
        const { modifiedCount } = await Submission.updateOne({ _id: item._id, status: "pending" }, { status });
        if (!modifiedCount) throw new BotError("This was already reviewed.");

        const reward = status === "approved" && item.kind === "work" ? points ?? config.staff.workPoints : 0;
        if (status === "approved") {
            try {
                const target = await reviewer.guild.members.fetch(item.userId);
                if (item.kind === "promotion") await this.step(reviewer, target, 1);
                else await this.award(reviewer, target, reward);
            } catch (error) {
                await Submission.updateOne({ _id: item._id }, { status: "pending" });
                throw error;
            }
        }
        const doc = await Staff.findOne(this.where(reviewer.guild.id, item.userId)).lean();
        if (doc) {
            await postWorklog(this.botId, reviewer.guild, await this.postName(reviewer.guild, doc.department, doc.rank), {
                embeds: [staffCard(`${status === "approved" ? "✅" : "❌"} ${item.kind === "work" ? "Work" : "Promotion"} ${status}`, doc.department,
                    [["👤 Staff member", `<@${item.userId}>`], ["🛡️ Reviewed by", `<@${reviewer.id}>`], ...(reward ? [["🌟 Points awarded", `+${reward} pts`] as [string, string]] : [])],
                    feedback ? ["Feedback", feedback] : ["Work", item.text], status === "approved" ? 0x3ecf8e : 0xf0655d)],
                allowedMentions: { parse: [] },
            });
        }
        return `Request ${status}${reward ? `, ${reward} points awarded` : ""}.`;
    }

    // reviews the oldest request a member is waiting on
    async review(reviewer: GuildMember, target: GuildMember, status: "approved" | "rejected", points?: number, feedback = "") {
        const item = await Submission.findOne({ ...this.where(reviewer.guild.id, target.id), status: "pending" }).sort({ createdAt: 1 });
        if (!item) throw new BotError("They have nothing waiting for review.");
        return this.decide(reviewer, item.id, status, points, feedback);
    }

    // a written review of a staff member, kept on their record
    async giveReview(actor: GuildMember, target: GuildMember, stars: number, comment: string) {
        this.guard(actor, target);
        await this.requireSenior(actor, target.id);
        const doc = await this.record(actor.guild.id, target.id);
        await Submission.create({ ...this.where(actor.guild.id, target.id), kind: "review", status: "approved", text: `${stars}/5 by ${actor.user.tag}: ${comment}` });
        await this.log(target, `${actor.user.tag} reviewed ${target.user.tag}: ${stars}/5. ${comment}`, "📝 Staff review", doc.department,
            [["🛡️ Reviewed by", `<@${actor.id}>`], ["⭐ Rating", `${"⭐".repeat(stars)} (${stars}/5)`]], ["Review", comment]);
        await target.send(`You received a ${stars}/5 review in **${target.guild.name}**: ${comment}`).catch(() => {});
        return `Review saved for <@${target.id}>.`;
    }

    async onButton(interaction: ButtonInteraction, _client: Client<true>) {
        if (!interaction.inCachedGuild()) throw new BotError("Use this inside the server.");
        const [, decision, id] = interaction.customId.split(":");
        const result = await this.decide(interaction.member, id, decision === "approve" ? "approved" : "rejected");
        // a decided request keeps no buttons
        await interaction.message?.edit({ components: [] }).catch(() => {});
        return result;
    }
}

export default StaffService;
