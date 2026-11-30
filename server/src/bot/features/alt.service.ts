// Importing modules
import { Guild, GuildMember, User } from "discord.js";
import AltLink from "../../shared/models/altLink.model.js";
import configStore from "../core/config.store.js";
import logEvent from "../core/log.service.js";
import BotError from "../core/errors.js";
import { compare, Profile, SUSPECT_SCORE } from "./alt.rules.js";

// ponytail: every pair of the newest 2000 accounts is compared; index by name and avatar if servers outgrow it
const MAX_PROFILES = 2000;
const MAX_SUSPECTS = 100;

type Account = Profile & { name: string; avatarUrl: string };

const profile = (user: User, member: GuildMember | null, banned = false): Account => ({
    id: user.id,
    name: member?.displayName ?? user.username,
    names: [...new Set([user.username, user.globalName, member?.displayName].filter((name): name is string => Boolean(name)))],
    avatar: user.avatar ?? "",
    avatarUrl: user.displayAvatarURL({ size: 64 }),
    createdAt: user.createdTimestamp,
    joinedAt: member?.joinedTimestamp ?? null,
    banned,
});

const pair = (a: string, b: string) => (BigInt(a) < BigInt(b) ? { first: a, second: b } : { first: b, second: a });
const key = (a: string, b: string) => { const item = pair(a, b); return `${item.first}:${item.second}`; };

/**
 * Finds accounts that look like the same person, and remembers what staff decided about them.
 */
class AltService {
    constructor(private botId: string) {}

    private async accounts(guild: Guild) {
        if (guild.members.cache.size < guild.memberCount) await guild.members.fetch();
        // reading the ban list needs Ban Members; without it only current members are compared
        const bans = await guild.bans.fetch({ limit: 1000 }).catch(() => null);
        const people = [...guild.members.cache.values()].filter((member) => !member.user.bot)
            .sort((a, b) => (b.joinedTimestamp ?? 0) - (a.joinedTimestamp ?? 0)).map((member) => profile(member.user, member));
        const banned = [...(bans?.values() ?? [])].filter((ban) => !ban.user.bot).map((ban) => profile(ban.user, null, true));
        return [...banned, ...people].slice(0, MAX_PROFILES);
    }

    // everything the dashboard shows: pairs to check and pairs already decided
    async overview(guild: Guild) {
        const [accounts, links] = await Promise.all([
            this.accounts(guild),
            AltLink.find({ botId: this.botId, guildId: guild.id }).sort({ updatedAt: -1 }).lean(),
        ]);
        const decided = new Set(links.map((link) => `${link.first}:${link.second}`));

        const suspects = [];
        for (let i = 0; i < accounts.length; i++) {
            for (let j = i + 1; j < accounts.length; j++) {
                const match = compare(accounts[i], accounts[j]);
                if (match.score >= SUSPECT_SCORE && !decided.has(key(accounts[i].id, accounts[j].id))) {
                    suspects.push({ ...match, accounts: [accounts[i], accounts[j]] });
                }
            }
        }

        const known = new Map(accounts.map((account) => [account.id, account]));
        const describe = (id: string) => known.get(id) ?? { id, name: "Left the server", avatarUrl: "", banned: false, createdAt: 0 };
        return {
            suspects: suspects.sort((a, b) => b.score - a.score).slice(0, MAX_SUSPECTS),
            linked: links.filter((link) => link.status === "linked").map((link) => ({ id: String(link._id), by: link.by, accounts: [describe(link.first), describe(link.second)] })),
            cleared: links.filter((link) => link.status === "cleared").map((link) => ({ id: String(link._id), by: link.by, accounts: [describe(link.first), describe(link.second)] })),
        };
    }

    async decide(guild: Guild, a: string, b: string, status: "linked" | "cleared", by: string) {
        if (a === b) throw new BotError("Pick two different accounts.");
        await AltLink.updateOne({ botId: this.botId, guildId: guild.id, ...pair(a, b) }, { status, by }, { upsert: true });
        await logEvent(this.botId, guild, "security", `${by} marked <@${a}> and <@${b}> as ${status === "linked" ? "the same person" : "unrelated"}.`);
    }

    async forget(guild: Guild, id: string) {
        await AltLink.deleteOne({ _id: id, botId: this.botId, guildId: guild.id });
    }

    // linked accounts and lookalikes of one person, in words
    async report(guild: Guild, user: User) {
        const accounts = await this.accounts(guild);
        const subject = accounts.find((account) => account.id === user.id) ?? profile(user, null);
        const links = await AltLink.find({ botId: this.botId, guildId: guild.id, $or: [{ first: user.id }, { second: user.id }] }).lean();
        const other = (link: { first: string; second: string }) => (link.first === user.id ? link.second : link.first);
        const banned = new Set(accounts.filter((account) => account.banned).map((account) => account.id));
        const decided = new Set(links.map(other));

        const linked = links.filter((link) => link.status === "linked")
            .map((link) => `🔗 <@${other(link)}>${banned.has(other(link)) ? " (banned)" : ""}`);
        const suspects = accounts.filter((account) => account.id !== user.id && !decided.has(account.id))
            .map((account) => ({ account, ...compare(subject, account) }))
            .filter((match) => match.score >= SUSPECT_SCORE).sort((a, b) => b.score - a.score).slice(0, 5)
            .map((match) => `🔎 <@${match.account.id}>${match.account.banned ? " (banned)" : ""} · ${match.score}% · ${match.reasons.join(", ")}`);
        return { linked, suspects };
    }

    // warns staff when a new member looks like someone already known
    async onJoin(member: GuildMember) {
        const { security } = await configStore.get(this.botId, member.guild.id);
        if (!security.altAlerts || member.user.bot) return;
        const { linked, suspects } = await this.report(member.guild, member.user);
        if (!linked.length && !suspects.length) return;
        await logEvent(this.botId, member.guild, "security", [`Possible alt account: <@${member.id}> just joined.`, ...linked, ...suspects].join("\n"));
    }
}

export default AltService;
