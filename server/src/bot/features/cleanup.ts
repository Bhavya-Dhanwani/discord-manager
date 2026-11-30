// Importing modules
import { Guild, GuildMember, GuildTextBasedChannel, PermissionFlagsBits } from "discord.js";

const { ViewChannel, ReadMessageHistory, ManageMessages } = PermissionFlagsBits;

/**
 * Deletes one person's recent messages, looking at the last 100 messages of each channel.
 * Only touches channels that both the moderator and the bot can see.
 */
async function deleteMessagesOf(guild: Guild, actor: GuildMember, userId: string, amount: number, only?: GuildTextBasedChannel) {
    const channels = only ? [only] : [...guild.channels.cache.values()].filter((channel) => channel.isTextBased());
    let deleted = 0;

    for (const channel of channels as GuildTextBasedChannel[]) {
        if (deleted >= amount) break;
        const mine = channel.permissionsFor(guild.members.me!);
        if (!mine?.has([ViewChannel, ReadMessageHistory, ManageMessages])) continue;
        if (!channel.permissionsFor(actor)?.has(ViewChannel)) continue;

        // one unreadable channel should not stop the rest
        const recent = await channel.messages.fetch({ limit: 100 }).catch(() => null);
        const theirs = [...(recent?.values() ?? [])].filter((message) => message.author.id === userId).slice(0, amount - deleted);
        if (theirs.length) deleted += (await channel.bulkDelete(theirs, true).catch(() => null))?.size ?? 0;
    }

    return deleted;
}

export default deleteMessagesOf;
