// Importing modules
import { ChannelType, Guild } from "discord.js";
import configStore from "../core/config.store.js";
import { plainName } from "./channel.emoji.js";

// what a new Discord server comes with
const CATEGORIES = ["text channels", "voice channels"];
const CHANNELS = ["general"];

/**
 * The channels Discord made with the server, channels first and their categories after. Anything
 * the settings point at is kept, and so is every channel with a name or place of your own.
 */
async function defaultChannels(botId: string, guild: Guild) {
    const used = JSON.stringify(await configStore.get(botId, guild.id));
    const named = (name: string, list: string[]) => list.includes(plainName(name).trim().toLowerCase());
    const all = [...guild.channels.cache.values()];
    const categories = all.filter((item) => item.type === ChannelType.GuildCategory && named(item.name, CATEGORIES) && !used.includes(item.id));
    const channels = all.filter((item) => (item.type === ChannelType.GuildText || item.type === ChannelType.GuildVoice)
        // only the untouched names: setup's own channels carry an emoji
        && CHANNELS.includes(item.name.toLowerCase()) && !used.includes(item.id)
        && (!item.parentId || categories.some((category) => category.id === item.parentId)));
    // a category goes only when everything inside it goes too
    const empty = categories.filter((category) => all.every((item) => !("parentId" in item) || item.parentId !== category.id || channels.includes(item as typeof channels[number])));
    return [...channels, ...empty];
}

export default defaultChannels;
