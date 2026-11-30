// Importing modules
import { ChannelType, Guild, OverwriteType, PermissionFlagsBits, TextChannel } from "discord.js";
import configStore from "../core/config.store.js";

const { ViewChannel, ReadMessageHistory, SendMessages, AttachFiles, EmbedLinks } = PermissionFlagsBits;
const creating = new Map<string, Promise<TextChannel>>();

export interface Reader { id: string; type: OverwriteType }

/**
 * A hidden channel the ticket system posts into. Created on first use when none is chosen,
 * and every current reader is given access to it.
 */
async function privateChannel(botId: string, guild: Guild, setting: "alertChannelId" | "transcriptChannelId", name: string, readers: Reader[]) {
    const { tickets } = await configStore.get(botId, guild.id);
    let channel = guild.channels.cache.get(tickets[setting]) as TextChannel | undefined;

    if (!channel) {
        const key = `${guild.id}:${setting}`;
        let pending = creating.get(key);
        if (!pending) {
            pending = (async () => {
                const made = await guild.channels.create({
                    name,
                    type: ChannelType.GuildText,
                    parent: tickets.categoryId || null,
                    permissionOverwrites: [
                        { id: guild.roles.everyone.id, type: OverwriteType.Role, deny: [ViewChannel] },
                        { id: guild.client.user.id, type: OverwriteType.Member, allow: [ViewChannel, SendMessages, ReadMessageHistory, AttachFiles, EmbedLinks] },
                    ],
                    reason: "Ticket system",
                });
                const current = (await configStore.get(botId, guild.id)).tickets;
                await configStore.update(botId, guild.id, { tickets: { ...current, [setting]: made.id } });
                return made;
            })().finally(() => creating.delete(key));
            creating.set(key, pending);
        }
        channel = await pending;
    }

    for (const reader of readers) {
        if (channel.permissionOverwrites.cache.has(reader.id)) continue;
        await channel.permissionOverwrites.edit(reader.id, { ViewChannel: true, ReadMessageHistory: true }, { type: reader.type }).catch(() => {});
    }
    return channel;
}

export default privateChannel;
