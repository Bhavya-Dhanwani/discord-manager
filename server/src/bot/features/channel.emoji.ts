// Importing modules
import { ChannelType, GuildBasedChannel } from "discord.js";
import BotError from "../core/errors.js";

const ONE = "(?:\\p{Regional_Indicator}{2}|\\p{Extended_Pictographic}(?:\\uFE0F|\\p{Emoji_Modifier})?(?:\\u200D\\p{Extended_Pictographic}(?:\\uFE0F|\\p{Emoji_Modifier})?)*)";
const SINGLE = new RegExp(`^${ONE}$`, "u");
// one or more emojis at the start, with whatever divider follows them
const PREFIX = new RegExp(`^(?:${ONE}\\s*)+(?:[｜|丨┃︱│・•\\-_]\\s*)*`, "u");
const DIVIDER = "｜";

// the arrow in front of category names, as in Not Your College
const CATEGORY_ARROW = "╰┈➤";
const arrowOf = (name: string) => (name.startsWith(CATEGORY_ARROW) ? `${CATEGORY_ARROW} ` : "");
const withoutArrow = (name: string) => (arrowOf(name) ? name.slice(CATEGORY_ARROW.length).trimStart() : name);

// the name without the arrow and emoji in front of it
const plainName = (name: string) => withoutArrow(name).replace(PREFIX, "") || name;
const hasEmoji = (name: string) => plainName(name) !== withoutArrow(name);

// the name with this emoji in front, replacing any earlier one; an empty emoji removes it
function decorate(name: string, emoji: string) {
    const base = plainName(name);
    if (!emoji) return `${arrowOf(name)}${base}`;
    if (!SINGLE.test(emoji)) throw new BotError("Use one standard emoji. Custom server emojis cannot go in channel names.");
    return `${arrowOf(name)}${emoji}${DIVIDER}${base}`.slice(0, 100);
}

// renames a channel; Discord queues a third rename within ten minutes, which is reported instead of waited for
async function setChannelEmoji(channel: GuildBasedChannel, emoji: string, by: string) {
    if (channel.isThread()) throw new BotError("Pick a channel, not a thread.");
    const name = decorate(channel.name, emoji.trim());
    if (name === channel.name) return `<#${channel.id}> already looks like that.`;
    const done = await Promise.race([
        channel.setName(name, `Changed by ${by}`).then(() => true),
        new Promise<boolean>((resolve) => setTimeout(resolve, 4000, false).unref()),
    ]);
    return done ? `Renamed to **${name}**.` : `Discord limits renaming. It will become **${name}** in a few minutes.`;
}

// starts a rename and says whether Discord applied it straight away
const rename = (channel: Exclude<GuildBasedChannel, { isThread(): true }>, name: string, by: string) => Promise.race([
    channel.setName(name, `Changed by ${by}`).then(() => "done" as const, () => "failed" as const),
    new Promise<"queued">((resolve) => setTimeout(resolve, 4000, "queued").unref()),
]);

/**
 * The same emoji on a category and every channel in it; an empty emoji removes them. Channels the
 * caller cannot see, and any listed in `skip`, are left alone.
 */
async function setCategoryEmoji(category: GuildBasedChannel, emoji: string, by: string, allowed: (channel: GuildBasedChannel) => boolean = () => true, skip: string[] = []) {
    const members = [...category.guild.channels.cache.values()]
        .filter((channel) => (channel.id === category.id || channel.parentId === category.id) && !channel.isThread() && !skip.includes(channel.id) && allowed(channel));
    // checked once up front, so a bad emoji changes nothing
    decorate("check", emoji.trim());
    const results = await Promise.all(members.map(async (channel) => {
        const name = decorate(channel.name, emoji.trim());
        return name === channel.name ? "same" : rename(channel as Parameters<typeof rename>[0], name, by);
    }));
    const count = (value: string) => results.filter((item) => item === value).length;
    return [
        `${emoji ? "Set" : "Removed"} the emoji on **${count("done")}** name(s) in **${plainName(category.name)}**.`,
        count("queued") && `${count("queued")} will change in a few minutes, because Discord limits renaming.`,
        count("failed") && `${count("failed")} could not be renamed. Check my permissions.`,
    ].filter(Boolean).join(" ");
}

// a category changes as a whole, any other channel on its own
const applyEmoji = (channel: GuildBasedChannel, emoji: string, by: string, allowed?: (channel: GuildBasedChannel) => boolean, skip?: string[]) =>
    channel.type === ChannelType.GuildCategory ? setCategoryEmoji(channel, emoji, by, allowed, skip) : setChannelEmoji(channel, emoji, by);

export { CATEGORY_ARROW, plainName, hasEmoji, decorate, setChannelEmoji, applyEmoji };
