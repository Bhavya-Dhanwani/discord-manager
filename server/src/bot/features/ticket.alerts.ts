// Importing modules
import { ButtonBuilder, ButtonStyle, Guild, OverwriteType } from "discord.js";
import configStore from "../core/config.store.js";
import logger from "../../shared/config/logger.config.js";
import privateChannel from "./ticket.channels.js";
import { grantedTargets } from "./ticket.access.js";
import { alertCard, CardTicket, noticeCard } from "./ticket.cards.js";

export type AlertTicket = CardTicket & { alertMessageId: string; nudgeMessageId?: string };

/**
 * The staff-only channel where every ticket is listed.
 */
class TicketAlerts {
    constructor(private botId: string) {}

    // the alerts channel, with every current staff role and grant able to read it
    private async channel(guild: Guild) {
        const config = await configStore.get(this.botId, guild.id);
        return privateChannel(this.botId, guild, "alertChannelId", "ticket-alerts", [
            ...config.tickets.staffRoleIds.filter((id) => guild.roles.cache.has(id)).map((id) => ({ id, type: OverwriteType.Role })),
            ...grantedTargets(guild, config, ["tickets.manage", "tickets.bypass"]),
        ]);
    }

    prepare(guild: Guild) {
        return this.channel(guild);
    }

    private async staffRoles(guild: Guild) {
        const { tickets } = await configStore.get(this.botId, guild.id);
        return tickets.staffRoleIds.filter((id) => guild.roles.cache.has(id));
    }

    // posts the card of a new ticket and returns the message id, or "" if it could not be posted
    async post(guild: Guild, ticket: AlertTicket) {
        try {
            const channel = await this.channel(guild);
            const roles = await this.staffRoles(guild);
            const message = await channel.send({ ...alertCard(ticket, roles), allowedMentions: { roles } });
            return message.id;
        } catch (error) {
            logger.warn({ err: error }, "Could not post a ticket alert");
            return "";
        }
    }

    // redraws the card after the ticket changed
    async update(guild: Guild, ticket: AlertTicket) {
        if (!ticket.alertMessageId) return;
        try {
            const channel = await this.channel(guild);
            await channel.messages.edit(ticket.alertMessageId, alertCard(ticket));
            // once someone has the ticket again, the call for help loses its button
            if (ticket.nudgeMessageId && (ticket.status !== "open" || ticket.assigneeId)) {
                const outcome = ticket.status === "open" ? `✅ <@${ticket.assigneeId}> picked up ticket #${ticket.number}.` : `Ticket #${ticket.number} is ${ticket.status}.`;
                await channel.messages.edit(ticket.nudgeMessageId, noticeCard(outcome, 0x3ecf8e));
            }
        } catch (error) {
            logger.debug({ err: error }, "Could not update a ticket alert");
        }
    }

    // a new message that pings staff and can be claimed from, since editing the card notifies nobody
    async nudge(guild: Guild, ticket: AlertTicket, content: string) {
        try {
            const channel = await this.channel(guild);
            const roles = await this.staffRoles(guild);
            const ping = roles.map((id) => `<@&${id}>`).join(" ");
            const message = await channel.send({
                ...noticeCard([ping, content].filter(Boolean).join("\n"), 0xe6ad45, [
                    new ButtonBuilder().setCustomId(`ticket:claim:${ticket.id}`).setLabel("Claim ticket").setStyle(ButtonStyle.Primary),
                    new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel("Open ticket").setURL(`https://discord.com/channels/${ticket.guildId}/${ticket.channelId}`),
                ]),
                allowedMentions: { roles },
            });
            return message.id;
        } catch (error) {
            logger.warn({ err: error }, "Could not notify ticket staff");
            return "";
        }
    }
}

export default TicketAlerts;
