// Importing modules
import { ChannelType, EmbedBuilder, ForumChannel, Guild, MessageCreateOptions, MessageFlags } from "discord.js";
import configStore from "../core/config.store.js";
import logger from "../../shared/config/logger.config.js";

// posts being made right now, so two entries at once do not create two posts
const making = new Map<string, Promise<Awaited<ReturnType<ForumChannel["threads"]["create"]>>>>();

// the forum post with this name, opened again if it went quiet, or made if there is none
async function post(forum: ForumChannel, name: string, opening = `Worklog: **${name}**`) {
    const named = (list: { find: (test: (item: { name: string }) => boolean) => unknown }) => list.find((item) => item.name === name) as Awaited<ReturnType<ForumChannel["threads"]["create"]>> | undefined;
    const found = named(forum.threads.cache)
        ?? named((await forum.threads.fetchActive()).threads)
        ?? named((await forum.threads.fetchArchived({ limit: 100 })).threads);
    if (found) {
        if (found.archived) await found.setArchived(false);
        return found;
    }
    const key = `${forum.id}:${name}`;
    let pending = making.get(key);
    if (!pending) {
        pending = forum.threads.create({ name, message: { content: opening, allowedMentions: { parse: [] } } }).finally(() => making.delete(key));
        making.set(key, pending);
    }
    return pending;
}

/**
 * Sends a message into the worklog: a post of that name in the forum, or the channel itself where
 * the server has no forum. Returns false if there is nowhere to write.
 */
async function postWorklog(botId: string, guild: Guild, name: string, message: MessageCreateOptions) {
    const { staff } = await configStore.get(botId, guild.id);
    const channel = guild.channels.cache.get(staff.workForumId);
    if (!channel) return false;
    const silent = { ...message, flags: MessageFlags.SuppressNotifications as const };
    try {
        if (channel.type === ChannelType.GuildForum) await (await post(channel, name)).send(silent);
        else if (channel.isTextBased()) await channel.send(silent);
        else return false;
        return true;
    } catch (error) {
        logger.warn({ err: error }, "Could not write to the worklog");
        return false;
    }
}

// makes the guide, one post for each rank and the "Logs" post, so the forum is ready before any work arrives
async function prepareWorklog(forum: ForumChannel, ranks: string[]) {
    await post(forum, "Logs", "**Staff operations**\nStrikes, promotions, points and reviews are recorded here.");
    for (const [index, name] of ranks.entries()) {
        const reviewer = ranks.slice(index + 1).join(" or ") || "the server owner and administrators";
        await post(forum, name, `**${name} worklog**\nWork logged with \`/staff work done\` by a ${name} appears here.\nReviewed by: **${reviewer}**.`);
    }
    // made last, so it shows at the top
    await post(forum, "How to log work", [
        "**How to log work**",
        "1. Do the work.",
        "2. Run `/staff work done` and describe it. Add a proof link if you have one.",
        "3. A higher rank reviews it with **Approve**, **Reject** or `/staff work review`, and awards points.",
        "",
        "**Who reviews whom**",
        ...ranks.map((name, index) => `• ${name} → ${ranks.slice(index + 1).join(" or ") || "server owner and administrators"}`),
        "The server owner can review anyone.",
    ].join("\n"));
}

// one staff action as a card: who it is about, the details, and any written reason
function staffCard(title: string, department: string, lines: [label: string, value: string | number][], note?: [heading: string, text: string], color = 0xf0a132) {
    const now = Math.floor(Date.now() / 1000);
    return new EmbedBuilder().setColor(color).setTitle(title.slice(0, 256)).setDescription([
        `**${department} Department • Staff Operations**`,
        lines.map(([label, value]) => `> **${label}:** ${value}`).join("\n"),
        note?.[1] ? `📝 **${note[0]}:**\n\`\`\`\n${note[1].replace(/`/g, "'").slice(0, 1500)}\n\`\`\`` : "",
        `-# 🕒 Recorded on <t:${now}:f> (<t:${now}:R>)`,
    ].filter(Boolean).join("\n\n"));
}

export { postWorklog, prepareWorklog, staffCard };
