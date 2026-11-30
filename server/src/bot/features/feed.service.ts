// Importing modules
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { EmbedBuilder, Guild } from "discord.js";
import Feed from "../../shared/models/feed.model.js";
import { fetchText } from "../audio/safe.stream.js";
import logger from "../../shared/config/logger.config.js";
import BotError from "../core/errors.js";
import { parseFeed, youtubeId } from "./feed.rules.js";

const CHECK_EVERY = 5 * 60_000;
const MAX_FEEDS = 20;
const MAX_NEW = 3;
const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const YOUTUBE_HOSTS = ["youtube.com", "www.youtube.com", "m.youtube.com"];

export interface NewFeed {
    kind: "youtube" | "rss" | "incoming";
    name: string;
    link: string;
    channelId: string;
    template?: string;
}

export interface Incoming {
    content?: string;
    title?: string;
    description?: string;
    url?: string;
    image?: string;
}

/**
 * Announces new videos and articles, and relays whatever outside services send to an incoming
 * webhook, such as an automation watching Instagram.
 */
class FeedService {
    private running = new Set<string>();

    constructor(private botId: string) {}

    // turns what someone typed into the address of a YouTube channel's feed
    private async youtubeFeed(input: string) {
        let id = youtubeId(input);
        if (!id) {
            const text = input.startsWith("@") ? `https://www.youtube.com/${input}` : input;
            const url = URL.canParse(text) ? new URL(text) : null;
            if (!url || !YOUTUBE_HOSTS.includes(url.hostname)) throw new BotError("Paste a YouTube channel link, @handle or channel ID.");
            id = youtubeId(await fetchText(`https://www.youtube.com${url.pathname}`));
        }
        if (!id) throw new BotError("I could not find that YouTube channel. Paste its channel ID, which starts with UC.");
        return `https://www.youtube.com/feeds/videos.xml?channel_id=${id}`;
    }

    async add(guild: Guild, input: NewFeed) {
        const where = { botId: this.botId, guildId: guild.id };
        if (await Feed.countDocuments(where) >= MAX_FEEDS) throw new BotError(`A server can have up to ${MAX_FEEDS} connections.`);
        const base = { ...where, kind: input.kind, name: input.name, channelId: input.channelId, ...(input.template && { template: input.template }) };

        if (input.kind === "incoming") {
            const token = randomBytes(24).toString("base64url");
            const feed = await Feed.create({ ...base, tokenHash: hash(token) });
            return { path: `/api/hooks/${feed.id}/${token}` };
        }

        const url = input.kind === "youtube" ? await this.youtubeFeed(input.link.trim()) : input.link.trim();
        const items = parseFeed(await fetchText(url));
        if (!items.length) throw new BotError("I found nothing to follow at that address.");
        // what is already there counts as seen, so only later posts are announced
        await Feed.create({ ...base, url, seen: items.map((item) => item.id), checkedAt: new Date() });
        return { path: "" };
    }

    private async send(guild: Guild, channelId: string, message: { content?: string; embeds?: EmbedBuilder[] }) {
        const channel = guild.channels.cache.get(channelId);
        if (!channel?.isTextBased()) throw new BotError("The channel for this connection no longer exists.");
        // outside text can never ping anyone
        await channel.send({ ...message, allowedMentions: { parse: [] } });
    }

    // checks every feed that is due; `read` is replaceable for testing
    async tick(guild: Guild, now = Date.now(), read: (url: string) => Promise<string> = fetchText) {
        if (this.running.has(guild.id)) return;
        this.running.add(guild.id);
        try {
            const due = await Feed.find({
                botId: this.botId, guildId: guild.id, enabled: true, kind: { $ne: "incoming" },
                $or: [{ checkedAt: null }, { checkedAt: { $lte: new Date(now - CHECK_EVERY) } }],
            });
            for (const feed of due) {
                try {
                    const items = parseFeed(await read(feed.url));
                    const fresh = items.filter((item) => !feed.seen.includes(item.id)).slice(0, MAX_NEW).reverse();
                    for (const item of fresh) {
                        const content = feed.template.replaceAll("{name}", feed.name).replaceAll("{title}", item.title).replaceAll("{link}", item.link);
                        await this.send(guild, feed.channelId, { content: content.slice(0, 2000) });
                    }
                    feed.seen = [...new Set([...items.map((item) => item.id), ...feed.seen])].slice(0, 200);
                    feed.error = "";
                } catch (error) {
                    feed.error = error instanceof BotError ? error.message : "The last check failed.";
                    logger.debug({ err: error }, "Could not check a feed");
                }
                feed.checkedAt = new Date(now);
                await feed.save();
            }
        } finally {
            this.running.delete(guild.id);
        }
    }

    // whether this secret belongs to the incoming webhook
    async verify(feedId: string, token: string) {
        const feed = await Feed.findOne({ _id: feedId, botId: this.botId, kind: "incoming", enabled: true }).select("+tokenHash");
        return feed && timingSafeEqual(Buffer.from(feed.tokenHash), Buffer.from(hash(token))) ? feed : null;
    }

    async deliver(guild: Guild, channelId: string, name: string, data: Incoming) {
        const link = (value?: string) => (value && /^https?:\/\/\S+$/.test(value) ? value.slice(0, 1000) : "");
        const embed = new EmbedBuilder().setColor(0x5b66f4).setFooter({ text: name });
        if (data.title) embed.setTitle(String(data.title).slice(0, 256));
        if (data.description) embed.setDescription(String(data.description).slice(0, 4000));
        if (link(data.url)) embed.setURL(link(data.url));
        if (link(data.image)) embed.setImage(link(data.image));
        const rich = Boolean(data.title || data.description || link(data.image));
        const content = [data.content && String(data.content), !rich && link(data.url)].filter(Boolean).join("\n").slice(0, 2000);
        if (!content && !rich) throw new BotError("Send at least one of content, title, description, url or image.");
        await this.send(guild, channelId, { content: content || undefined, embeds: rich ? [embed] : [] });
    }
}

export default FeedService;
