// Importing modules
import { ChannelType, Guild, OverwriteType, PermissionFlagsBits, PrivateThreadChannel, TextChannel } from "discord.js";
import configStore from "../core/config.store.js";
import logger from "../../shared/config/logger.config.js";
import BotError from "../core/errors.js";
import { grantedTargets } from "./ticket.access.js";
import { panelCard } from "./ticket.cards.js";
import picture from "../../shared/utils/picture.util.js";

const { ViewChannel, SendMessages, SendMessagesInThreads, ManageThreads, CreatePublicThreads, CreatePrivateThreads, ReadMessageHistory } = PermissionFlagsBits;

/**
 * Tickets are private threads under one support channel. Only people added to a thread can see it,
 * apart from those with "Manage Threads" there, which is how ticket bypass is granted.
 */
class TicketThreads {
    private creating = new Map<string, Promise<TextChannel>>();

    constructor(private botId: string) {}

    // a read-only channel with the ticket buttons, made when none has been chosen
    private async createSupport(guild: Guild) {
        const config = await configStore.get(this.botId, guild.id);
        const channel = await guild.channels.create({
            name: "get-support",
            type: ChannelType.GuildText,
            parent: config.tickets.categoryId || null,
            permissionOverwrites: [
                {
                    id: guild.roles.everyone.id, type: OverwriteType.Role,
                    allow: [ViewChannel, SendMessagesInThreads, ReadMessageHistory], deny: [SendMessages, CreatePublicThreads, CreatePrivateThreads],
                },
                { id: guild.client.user.id, type: OverwriteType.Member, allow: [ViewChannel, SendMessages, SendMessagesInThreads, CreatePrivateThreads] },
            ],
            reason: "Ticket support channel",
        });
        await configStore.update(this.botId, guild.id, { tickets: { ...config.tickets, channelId: channel.id } });
        await channel.send(panelCard(config.tickets, await picture(this.botId, channel.guildId, config.tickets.bannerUrl, "ticket-banner")));
        return channel;
    }

    // the channel ticket threads live in, with bypass holders able to see every thread
    async support(guild: Guild) {
        const config = await configStore.get(this.botId, guild.id);
        let channel = guild.channels.cache.get(config.tickets.channelId) as TextChannel | undefined;
        if (!channel || channel.type !== ChannelType.GuildText) {
            let pending = this.creating.get(guild.id);
            if (!pending) {
                pending = this.createSupport(guild).finally(() => this.creating.delete(guild.id));
                this.creating.set(guild.id, pending);
            }
            channel = await pending;
        }

        for (const target of grantedTargets(guild, config, ["tickets.bypass"])) {
            if (channel.permissionOverwrites.cache.get(target.id)?.allow.has(ManageThreads)) continue;
            await channel.permissionOverwrites
                .edit(target.id, { ViewChannel: true, ManageThreads: true, SendMessagesInThreads: true }, { type: target.type })
                .catch((error) => logger.warn({ err: error }, "Could not give ticket bypass; the bot needs Manage Threads"));
        }
        return channel;
    }

    async create(guild: Guild, name: string, userId: string) {
        const channel = await this.support(guild);
        const thread = await channel.threads.create({
            name: name.slice(0, 100), type: ChannelType.PrivateThread, invitable: false, autoArchiveDuration: 10080, reason: "New ticket",
        }).catch((error) => {
            logger.warn({ err: error }, "Could not create a ticket thread");
            throw new BotError("I cannot create private threads in the support channel. Give me the Create Private Threads and Send Messages in Threads permissions.");
        });
        await thread.members.add(userId);
        return thread as PrivateThreadChannel;
    }

    // the ticket's thread, including one Discord has archived, or null once it is deleted
    async find(guild: Guild, threadId: string) {
        const found = guild.channels.cache.get(threadId) ?? await guild.channels.fetch(threadId).catch(() => null);
        return found?.isThread() ? found as PrivateThreadChannel : null;
    }

    canManage(thread: PrivateThreadChannel) {
        const me = thread.guild?.members.me ?? thread.client?.user.id;
        return Boolean(me && thread.permissionsFor(me)?.has(ManageThreads));
    }

    // closing stops further messages. Without Manage Threads the thread is left unlocked,
    // because the bot could then neither write in it nor unlock it again
    async setClosed(thread: PrivateThreadChannel, closed: boolean) {
        try {
            if (thread.archived) await thread.setArchived(false);
            if (this.canManage(thread)) await thread.setLocked(closed);
        } catch (error) {
            logger.warn({ err: error }, "Could not lock a ticket thread; the bot needs Manage Threads");
        }
    }
}

export default TicketThreads;
