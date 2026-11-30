// Importing modules
import { AttachmentBuilder, GuildMember, User } from "discord.js";
import Case from "../../shared/models/case.model.js";
import { logsFor } from "../../shared/dao/database.store.js";
import Member from "../../shared/models/member.model.js";
import Staff from "../../shared/models/staff.model.js";
import Submission from "../../shared/models/submission.model.js";
import Team from "../../shared/models/team.model.js";
import Ticket from "../../shared/models/ticket.model.js";
import logEvent, { who } from "../core/log.service.js";
import { Report, toHtml, toPdf } from "./report.render.js";
import type AltService from "./alt.service.js";
import type XpService from "./xp.service.js";

// ponytail: newest entries only, which keeps both files well under Discord's upload limit
const LIMIT = 300;

const day = (value?: Date | number | null) => (value ? `${new Date(value).toISOString().replace("T", " ").slice(0, 16)} UTC` : "Unknown");
const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Everything the bot knows about one person, as a web page and a PDF for staff.
 */
class ReportService {
    constructor(private botId: string, private alts: AltService, private xp: XpService) {}

    async create(actor: GuildMember, user: User, white = false) {
        const { guild } = actor;
        const where = { botId: this.botId, guildId: guild.id, userId: user.id };
        const scope = { botId: this.botId, guildId: guild.id };
        // the username only as a whole word, so a short name does not match inside others
        const mentions = new RegExp(`${user.id}|(^|[^\\w.])${escapeRegex(user.username)}(?![\\w])`, "i");

        const [member, ban, profile, rank, cases, tickets, handled, staff, submissions, teams, logs, alts] = await Promise.all([
            guild.members.fetch(user.id).catch(() => null),
            guild.bans.fetch(user.id).catch(() => null),
            Member.findOne(where).lean(),
            this.xp.rank(guild.id, user.id),
            Case.find(where).sort({ number: -1 }).limit(LIMIT).lean(),
            Ticket.find(where).sort({ number: -1 }).limit(LIMIT).lean(),
            Ticket.countDocuments({ ...scope, assigneeId: user.id }),
            Staff.findOne(where).lean(),
            Submission.find(where).sort({ createdAt: -1 }).limit(100).lean(),
            Team.find({ ...scope, memberIds: user.id }).lean(),
            // voice movement and edited or deleted messages are left out on purpose
            logsFor(this.botId).then((model) => model.find({ ...scope, category: { $nin: ["voice", "messages"] }, message: mentions }).sort({ createdAt: -1 }).limit(LIMIT).lean()).catch(() => []),
            this.alts.report(guild, user).catch(() => null),
        ]);

        const count = (...types: string[]) => cases.filter((item) => types.includes(item.type)).length;
        const warnings = cases.filter((item) => item.type === "warn");
        // mentions in stored text become names a reader understands
        const plain = (text: string) => text
            .replace(/<@!?(\d+)>/g, (_, id) => `@${guild.members.cache.get(id)?.user.username ?? id}`)
            .replace(/<@&(\d+)>/g, (_, id) => `@${guild.roles.cache.get(id)?.name ?? id}`)
            .replace(/<#(\d+)>/g, (_, id) => `#${guild.channels.cache.get(id)?.name ?? id}`)
            .replace(/<t:(\d+)(?::\w)?>/g, (_, seconds) => day(Number(seconds) * 1000))
            .replace(/\*\*|`/g, "");

        // the banner, accent colour and badges only come with a fresh copy of the account
        const full = await user.fetch(true).catch(() => user);
        const size = { extension: "png" as const, size: 512 as const };
        const pictures = [
            { label: "Profile picture", url: user.displayAvatarURL(size) },
            { label: "Server picture", url: member?.avatarURL?.(size) ?? "" },
            { label: "Banner", url: full.bannerURL?.(size) ?? "" },
            { label: "Server banner", url: member?.bannerURL?.(size) ?? "" },
            { label: "Avatar decoration", url: full.avatarDecorationURL?.() ?? "" },
        ].filter((item) => item.url);
        const badges = full.flags?.toArray().map((flag) => flag.replace(/([a-z])([A-Z0-9])/g, "$1 $2")) ?? [];
        const yes = (value?: boolean) => (value ? "Yes" : "No");

        const roles = member ? [...member.roles.cache.values()].filter((role) => role.id !== guild.id).sort((a, b) => b.position - a.position) : [];
        // Discord never shares a legal name, so this is only what the member wrote in their profile
        const realName = profile?.profile.find((item) => /name/i.test(item.label ?? "") && !/user ?name|nick/i.test(item.label ?? ""))?.value;
        const nickname = member?.nickname ?? "";
        const timedOut = member?.communicationDisabledUntilTimestamp ?? 0;
        const quarantined = cases.find((item) => item.type === "quarantine" && item.active);

        const report: Report = {
            name: member?.displayName ?? user.displayName ?? user.username,
            subtitle: `@${user.username} · ${user.id} · ${guild.name}`,
            avatar: member?.displayAvatarURL?.({ extension: "png", size: 128 }) ?? user.displayAvatarURL({ extension: "png", size: 128 }),
            pictures,
            white,
            badges: [
                member ? "In the server" : "Not in the server",
                ...(user.bot ? ["Bot"] : []),
                ...(ban ? ["Banned"] : []),
                ...(timedOut > Date.now() ? ["Timed out"] : []),
                ...(quarantined ? ["Quarantined"] : []),
            ],
            stats: [
                ["Warnings", String(warnings.length)],
                ["Active warnings", String(warnings.filter((item) => item.active).length)],
                ["Timeouts", String(count("timeout"))],
                ["Bans", String(count("ban", "softban"))],
                ["Kicks", String(count("kick"))],
                ["Quarantines", String(count("quarantine"))],
                ["Points", String(profile?.points ?? 0)],
                ["Linked alts", alts ? String(alts.linked.length) : "?"],
            ],
            sections: [
                {
                    title: "Identity",
                    rows: [
                        ["Real name", realName || "Not given"],
                        ["Server nickname", nickname || "None"],
                        ["Display name", user.globalName ?? "None"],
                        ["Username", user.username],
                        ["User ID", user.id],
                        ["Account created", day(user.createdTimestamp)],
                        ["Joined this server", member ? day(member.joinedTimestamp) : "Not a member now"],
                        ["Boosting since", member?.premiumSinceTimestamp ? day(member.premiumSinceTimestamp) : "Not boosting"],
                        ...(ban ? [["Ban reason", ban.reason ?? "None given"]] : []),
                        ...(timedOut > Date.now() ? [["Timed out until", day(timedOut)]] : []),
                    ],
                },
                {
                    title: "Discord profile",
                    rows: [
                        ["About me (bio)", "Discord does not let bots read it"],
                        ["Discord badges", badges.join(", ") || "None shown"],
                        ["Server tag", full.primaryGuild?.tag ?? "None"],
                        ["Profile colour", full.hexAccentColor ?? "None"],
                        ["Name colour here", member?.displayHexColor && member.displayHexColor !== "#000000" ? member.displayHexColor : "Default"],
                        ["Accepted the server rules screen", member ? yes(!member.pending) : "Not a member now"],
                    ],
                },
                { title: "Server profile (what they filled in)", rows: (profile?.profile ?? []).map((item) => [item.label ?? "", item.value ?? ""]), empty: "No profile filled in." },
                {
                    title: "Their own settings",
                    rows: profile ? [
                        ["Profile card colour", profile.color || "Default"], ["Profile hidden", yes(profile.hideProfile)], ["Hidden from leaderboards", yes(profile.hideBoard)],
                        ["XP turned off", yes(profile.xpOff)], ["Level-up messages muted", yes(profile.quietLevelUps)],
                        ["Looking for a team", yes(profile.lookingForTeam)], ["Away from tickets", yes(profile.ticketsAway)],
                        ["Profile post", profile.profileMessageId ? `https://discord.com/channels/${guild.id}/${profile.profileChannelId}/${profile.profileMessageId}` : "None"],
                    ] : [],
                    empty: "They have not changed anything.",
                },
                {
                    title: `Roles (${roles.length})`,
                    rows: roles.length ? [
                        ["Roles", roles.map((role) => role.name).join(", ")],
                        ["Powers", member!.permissions.has("Administrator") ? "Administrator" : member!.permissions.toArray()
                            .filter((name) => /Manage|Ban|Kick|Moderate|Mute|Deafen|Move|MentionEveryone|ViewAuditLog/.test(name))
                            .map((name) => name.replace(/([a-z])([A-Z])/g, "$1 $2")).join(", ") || "No staff powers"],
                    ] : [],
                    empty: "No roles.",
                },
                {
                    title: "Levels and activity totals",
                    rows: [
                        ["Level", String(rank.level)], ["XP", String(rank.xp)], ["Leaderboard position", rank.xp ? `#${rank.position}` : "Not ranked"],
                        ["Messages counted", String(rank.messages)], ["Daily streak", `${profile?.streak ?? 0} day(s)`],
                    ],
                },
                {
                    title: "Moderation history",
                    columns: ["Case", "Action", "Date", "By", "Reason"],
                    rows: cases.map((item) => [
                        `#${item.number}${item.type === "warn" && !item.active ? " (removed)" : ""}`, item.type, day(item.createdAt).slice(0, 10),
                        item.moderatorName, item.reason || "No reason",
                    ]),
                    empty: "Clean record.",
                },
                {
                    title: "Alt accounts",
                    rows: alts ? [...alts.linked.map((line) => ["Linked", plain(line)]), ...alts.suspects.map((line) => ["Possible", plain(line)])] : [],
                    empty: alts ? "No linked or lookalike accounts." : "Alt accounts could not be checked.",
                },
                {
                    title: `Tickets (opened ${tickets.length}, handled ${handled})`,
                    columns: ["Ticket", "Status", "Opened", "Rating", "Subject"],
                    rows: tickets.map((item) => [`#${item.number}`, item.status, day(item.createdAt).slice(0, 10), item.rating ? `${item.rating}/5` : "-", item.subject || item.type]),
                    empty: "No tickets opened.",
                },
                {
                    title: "Staff record",
                    rows: staff ? [
                        ["Department", staff.department], ["Rank step", String(staff.rank + 1)], ["Staff points", String(staff.points)],
                        ...staff.strikes.map((item) => ["Strike", `${day(item.at).slice(0, 10)} ${item.reason} (by ${item.by})`]),
                    ] : [],
                    empty: "Not on the staff list.",
                },
                {
                    title: "Submitted work and requests",
                    columns: ["Date", "Kind", "Status", "Text"],
                    rows: submissions.map((item) => [day(item.createdAt).slice(0, 10), item.kind, item.status, item.text]),
                },
                { title: "Teams", rows: teams.map((team) => [team.name, team.leaderId === user.id ? "Leader" : "Member"]), empty: "Not in a team." },
                {
                    title: "Everything else they did or had done (90 days)",
                    columns: ["When", "Kind", "What happened"],
                    rows: logs.map((item) => [day(item.createdAt).slice(0, 16), item.category, plain(item.message)]),
                },
            ],
            footer: `Made ${day(Date.now())} for @${actor.user.username}. Counts cover actions taken through this bot. Voice movement and edited or deleted messages are not included. `
                + "Alt matches are guesses, not proof. This file holds personal data: share it only with staff who need it.",
        };

        await logEvent(this.botId, guild, "dashboard", {
            title: "Member report downloaded", tone: "moved", by: actor.user, user,
            fields: [["About", who(user)], ["By", who(actor.user)]],
        });

        const base = `report-${user.id}`;
        return {
            content: `Report on <@${user.id}>. It holds personal data, so keep it private.`,
            allowedMentions: { parse: [] },
            files: [
                new AttachmentBuilder(Buffer.from(toHtml(report)), { name: `${base}.html` }),
                new AttachmentBuilder(await toPdf(report), { name: `${base}.pdf` }),
            ],
        };
    }
}

export default ReportService;
