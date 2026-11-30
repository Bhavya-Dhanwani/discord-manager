// Importing modules
import { Guild } from "discord.js";
import logger from "../../shared/config/logger.config.js";
import BotError from "../core/errors.js";

// plain emoji shown where a server has no custom one of that name
const PLAIN: Record<string, string> = {
    rules: "📖", Rocket: "🚀", Heart: "❤️", Ban_Hammer: "🔨", timeout: "⏳", quarantine: "🔒", hn_QuestionMark: "❓",
    dealwithcaution: "⚠️", File: "📁", handshake: "🤝", discord_clyde: "💬", thumbsup: "👍", Correct: "✅",
};

const MAX_IMPORT = 30;
// the largest custom emoji Discord accepts
const MAX_BYTES = 256_000;

// turns :name: into the server's emoji of that name, or a plain one for the rule book's names
function withEmojis(guild: Guild, text: string) {
    // the look-behind leaves emojis that are already written out alone
    return text.replace(/(?<!<a?):([A-Za-z0-9_]{2,32}):/g, (whole, name: string) => {
        const own = guild.emojis?.cache.find((emoji) => emoji.name === name);
        return own ? `<${own.animated ? "a" : ""}:${own.name}:${own.id}>` : PLAIN[name] ?? whole;
    });
}

// reads <:name:id> codes, or one "name id" per line, with gif at the end for a moving one
function parseEmojiCodes(text: string) {
    const found = [
        ...[...text.matchAll(/<(a?):(\w{2,32})(?:~\d+)?:(\d{17,20})>/g)].map((match) => ({ name: match[2], id: match[3], animated: match[1] === "a" })),
        ...[...text.matchAll(/^\s*:?(\w{2,32})(?:~\d+)?:?\s+(\d{17,20})(\s+gif)?\s*$/gm)].map((match) => ({ name: match[1], id: match[2], animated: Boolean(match[3]) })),
    ];
    return [...new Map(found.map((item) => [item.name, item])).values()].slice(0, MAX_IMPORT);
}

const download = async (url: string) => {
    const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    return response.ok ? Buffer.from(await response.arrayBuffer()) : null;
};

/**
 * Copies emojis into the server from their codes. The pictures only ever come from Discord's own
 * image server, and names the server already has are left as they are.
 */
async function importEmojis(guild: Guild, text: string, read: (url: string) => Promise<Buffer | null> = download) {
    const wanted = parseEmojiCodes(text);
    if (!wanted.length) throw new BotError("Paste emoji codes such as <:name:123456789012345678>, one per line.");
    const have = await guild.emojis.fetch();
    const added: string[] = [];
    const skipped: string[] = [];
    for (const item of wanted) {
        if (have.some((emoji) => emoji.name === item.name)) {
            skipped.push(item.name);
            continue;
        }
        const picture = await read(`https://cdn.discordapp.com/emojis/${item.id}.${item.animated ? "gif" : "png"}?size=128`).catch(() => null);
        const done = picture && picture.length <= MAX_BYTES && await guild.emojis
            .create({ name: item.name, attachment: picture, reason: "Copied in the dashboard" })
            .then(() => true, (error) => { logger.warn({ err: error }, "Could not copy an emoji"); return false; });
        (done ? added : skipped).push(item.name);
    }
    return { added, skipped };
}

export { withEmojis, parseEmojiCodes, importEmojis };
