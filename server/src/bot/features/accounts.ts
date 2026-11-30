// Importing modules
import { Guild } from "discord.js";

/**
 * Lists human members by Discord account age, oldest or newest first, to find veteran accounts
 * or suspicious fresh ones.
 */
async function listAccounts(guild: Guild, order: "oldest" | "newest", limit = 50) {
    // fetching the whole member list only when the cache is incomplete, Discord rate limits it
    if (guild.members.cache.size < guild.memberCount) await guild.members.fetch();

    return [...guild.members.cache.filter((member) => !member.user.bot).values()]
        .sort((a, b) => (a.user.createdTimestamp - b.user.createdTimestamp) * (order === "oldest" ? 1 : -1))
        .slice(0, limit)
        .map((member) => ({
            id: member.id,
            name: member.displayName,
            tag: member.user.tag,
            createdAt: member.user.createdTimestamp,
            joinedAt: member.joinedTimestamp,
        }));
}

export default listAccounts;
