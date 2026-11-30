// Importing modules
import {
    ActionRowBuilder, AttachmentBuilder, ButtonInteraction, Client, Guild, GuildMember, GuildTextBasedChannel,
    Message, ModalBuilder, ModalSubmitInteraction, TextInputBuilder, TextInputStyle, UserSelectMenuBuilder, UserSelectMenuInteraction,
} from "discord.js";
import Ticket from "../../shared/models/ticket.model.js";
import Member from "../../shared/models/member.model.js";
import TicketArchive from "./ticket.archive.js";
import { Line, readMessages, toText } from "./ticket.transcript.js";
import pickAssignee from "./ticket.assign.js";
import TicketAlerts from "./ticket.alerts.js";
import TicketThreads from "./ticket.threads.js";
import { anotherButton, noticeCard, panelCard, reviewCard, warningCard, welcomeCard } from "./ticket.cards.js";
import { canBypass, canHandle, isTicketStaff } from "./ticket.access.js";
import configStore from "../core/config.store.js";
import logEvent from "../core/log.service.js";
import logger from "../../shared/config/logger.config.js";
import BotError from "../core/errors.js";
import requirePermission from "../core/require.js";
import toAccessMember from "../core/member.js";
import { hasPermission } from "../core/access.js";
import picture from "../../shared/utils/picture.util.js";

export type TicketAction = "resolve" | "close" | "reopen" | "delete";

// how long a rated ticket stays before its thread is removed
const RATED_DELAY = 60_000;
// wait before trying again when a transcript could not be saved
const RETRY_DELAY = 10 * 60_000;

/**
 * Support tickets as private threads. Every ticket is announced in the staff alerts channel;
 * whoever claims it is added to the thread, and only they (and ticket bypass) can see it.
 */
class TicketService {
    private opening = new Set<string>();
    private ticking = new Set<string>();
    private alerts: TicketAlerts;
    private threads: TicketThreads;
    private archive: TicketArchive;

    constructor(private botId: string) {
        this.alerts = new TicketAlerts(botId);
        this.threads = new TicketThreads(botId);
        this.archive = new TicketArchive(botId);
    }

    // adds a line to the ticket's history
    private note(ticketId: unknown, text: string) {
        return Ticket.updateOne({ _id: ticketId }, { $push: { events: { at: new Date(), text } } });
    }

    private config(guildId: string) {
        return configStore.get(this.botId, guildId);
    }

    // posts the support message, and makes its channel the home of ticket threads
    async sendPanel(channel: GuildTextBasedChannel) {
        const config = await this.config(channel.guildId);
        if (channel.isThread()) throw new BotError("Pick a normal text channel.");
        await channel.send(panelCard(config.tickets, await picture(this.botId, channel.guildId, config.tickets.bannerUrl, "ticket-banner")));
        await configStore.update(this.botId, channel.guildId, { tickets: { ...config.tickets, channelId: channel.id } });
    }

    // makes the ticket channels ahead of the first ticket, and names the ones that were new
    async prepare(guild: Guild) {
        const before = (await this.config(guild.id)).tickets;
        await this.threads.support(guild);
        await this.alerts.prepare(guild);
        await this.archive.prepare(guild);
        const after = (await this.config(guild.id)).tickets;
        return ([["channelId", "get-support"], ["alertChannelId", "ticket-alerts"], ["transcriptChannelId", "ticket-transcripts"]] as const)
            .filter(([key]) => before[key] !== after[key]).map(([, name]) => name);
    }

    // the pop-up asking what the ticket is about, shown when a panel button is pressed
    async showForm(interaction: ButtonInteraction) {
        if (!interaction.inCachedGuild()) return;
        const index = Number(interaction.customId.split(":")[2]);
        const { tickets } = await this.config(interaction.guildId);
        const type = tickets.types[index] ?? tickets.types[0];
        const input = new TextInputBuilder().setCustomId("subject").setLabel("How can we help?")
            .setStyle(TextInputStyle.Paragraph).setMaxLength(800).setRequired(true);
        await interaction.showModal(new ModalBuilder().setCustomId(`ticket:form:${index}`).setTitle(type.label.slice(0, 45))
            .addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(input)));
    }

    onForm(interaction: ModalSubmitInteraction) {
        if (!interaction.inCachedGuild()) throw new BotError("Use this inside the server.");
        const index = Number(interaction.customId.split(":")[2]);
        return this.open(interaction.member, interaction.fields.getTextInputValue("subject"), index);
    }

    async open(member: GuildMember, subject = "", typeIndex = 0) {
        const { guild } = member;
        const { tickets } = await this.config(guild.id);
        if (!tickets.enabled) throw new BotError("Tickets are turned off here.");
        await requirePermission(this.botId, member, "tickets.open");

        // stopping double clicks from passing the open ticket limit
        const key = `${guild.id}:${member.id}`;
        if (this.opening.has(key)) throw new BotError("Your ticket is already being created.");
        this.opening.add(key);
        try {
            const openOnes = await Ticket.find({ botId: this.botId, guildId: guild.id, userId: member.id, status: "open" });
            const alive = [];
            for (const item of openOnes) {
                if (await this.threads.find(guild, item.channelId)) alive.push(item);
            }
            if (alive.length >= tickets.maxOpen) throw new BotError(`You already have an open ticket: <#${alive[0].channelId}>`);

            const type = tickets.types[typeIndex] ?? tickets.types[0];
            const number = await configStore.next(this.botId, guild.id, "ticketSeq");
            const thread = await this.threads.create(guild, `${String(number).padStart(4, "0")}-${member.user.username}`, member.id);
            const staffRoles = tickets.staffRoleIds.filter((id) => guild.roles.cache.has(id));
            const assignee = tickets.autoAssign
                ? await pickAssignee(this.botId, guild, staffRoles, member.id).catch(() => null)
                : null;
            const ticket = await Ticket.create({
                botId: this.botId, guildId: guild.id, number, channelId: thread.id, userId: member.id, userName: member.user.tag,
                type: type.label, subject, assigneeId: assignee?.id, assigneeName: assignee?.user.tag,
                events: [
                    { text: `Opened by ${member.user.tag}` },
                    ...(assignee ? [{ text: `Assigned automatically to ${assignee.user.tag}` }] : []),
                ],
            });
            await thread.send({ ...welcomeCard(ticket), allowedMentions: { users: [member.id] } });
            if (assignee) {
                await thread.members.add(assignee.id);
                await thread.send(noticeCard(`🙋 <@${assignee.id}> was assigned to this ticket.`));
            }
            ticket.alertMessageId = await this.alerts.post(guild, ticket);
            await ticket.save();
            await logEvent(this.botId, guild, "tickets", `${member.user.tag} opened ticket #${number}.`);
            return `Your ticket is ready: <#${thread.id}>`;
        } finally {
            this.opening.delete(key);
        }
    }

    // changes a ticket's state; `member` is omitted when the dashboard or the bot itself does it
    async setStatus(guild: Guild, channelId: string, action: TicketAction, member?: GuildMember, by = "the dashboard") {
        const ticket = await Ticket.findOne({ botId: this.botId, guildId: guild.id, channelId });
        if (!ticket) throw new BotError("This is not a ticket.");
        const config = await this.config(guild.id);
        const handler = !member || canHandle(member, config, ticket.assigneeId);
        const openerMay = member?.id === ticket.userId && (action === "resolve" || action === "close");
        if (!handler && !openerMay) throw new BotError("Only the person who claimed this ticket can do that.");

        const actorName = member ? `<@${member.id}>` : by;
        const actorTag = member?.user.tag ?? by;
        const thread = await this.threads.find(guild, channelId);

        // buttons on older cards stay clickable, so the ticket's state decides what is still allowed
        if (ticket.status !== "open" && action === "resolve") throw new BotError("This ticket is already finished.");
        if (ticket.status === "closed" && action === "close") throw new BotError("This ticket is already closed.");
        if (action !== "delete" && action !== "close" && !thread) throw new BotError("The ticket thread no longer exists.");
        if (action !== "delete" && thread?.locked && !this.threads.canManage(thread)) {
            throw new BotError("This ticket thread is locked. Give me the Manage Threads permission, or unlock it in Discord.");
        }

        // reading the conversation before anything changes, so a removed thread is not lost
        const keep = Boolean(config.tickets.transcripts && action !== "reopen" && thread);
        const lines: Line[] = keep ? await readMessages(thread!).catch(() => []) : [];

        if (action !== "delete" || ticket.status === "open") {
            ticket.status = action === "reopen" ? "open" : action === "resolve" ? "resolved" : "closed";
        }
        if (ticket.status === "closed") ticket.closedByName = actorTag;
        const done = { resolve: "Resolved", close: "Closed", reopen: "Reopened", delete: "Deleted" }[action];
        ticket.events.push({ at: new Date(), text: `${done} by ${actorTag}` });
        const ending = (action === "resolve" || action === "close") && Boolean(thread);
        ticket.deleteAt = ending ? new Date(Date.now() + config.tickets.unratedDeleteMinutes * 60_000) : undefined;
        if (action === "reopen") {
            ticket.lastActivityAt = new Date();
            ticket.warnedAt = undefined;
        }
        if (lines.length) ticket.transcript = toText(ticket, lines);
        await ticket.save();

        // the transcript is saved straight away, before the thread changes
        if (keep) {
            const saved = await this.archive.save(guild, ticket, lines);
            if (saved) ticket.archiveMessageId = saved;
            await ticket.save();
            if (!saved && action === "delete") throw new BotError("I could not save the transcript, so I kept the thread. Check my access to the transcript channel.");
        }

        if (action === "delete") {
            if (thread) await thread.delete(`Ticket deleted by ${actorTag}`);
            ticket.threadDeleted = true;
            await ticket.save();
        } else if (thread) {
            if (action === "reopen") {
                await this.threads.setClosed(thread, false);
                await thread.send(noticeCard(`🔓 Reopened by ${actorName}.`));
            } else {
                if (thread.archived) await thread.setArchived(false);
                await thread.send({ ...reviewCard(ticket, actorName, ticket.status as "resolved" | "closed", ticket.deleteAt!), allowedMentions: { users: [ticket.userId] } });
            }
        }
        await this.alerts.update(guild, ticket);
        await logEvent(this.botId, guild, "tickets", `${actorTag}: ${action} ticket #${ticket.number}.`);
        return action === "delete" ? `Ticket #${ticket.number} deleted.` : `Ticket #${ticket.number} is now ${ticket.status}.`;
    }

    // saves the final transcript of a finished ticket and removes its thread, once it is due
    async remove(guild: Guild, ticketId: unknown) {
        // taking the due time away first means a reopen or a second timer cannot remove it twice
        const ticket = await Ticket.findOneAndUpdate(
            { _id: ticketId, botId: this.botId, status: { $ne: "open" }, deleteAt: { $lte: new Date() } },
            { $unset: { deleteAt: 1 } },
            { returnDocument: "after" },
        ).select("+transcript");
        if (!ticket) return;

        try {
            const thread = await this.threads.find(guild, ticket.channelId);
            if (thread) {
                const { tickets } = await this.config(guild.id);
                if (tickets.transcripts) {
                    const lines = await readMessages(thread);
                    const saved = await this.archive.save(guild, ticket, lines);
                    if (!saved) throw new Error("The transcript could not be saved");
                    ticket.archiveMessageId = saved;
                    ticket.transcript = toText(ticket, lines);
                }
                await thread.delete("Finished ticket");
            }
            ticket.threadDeleted = true;
            await ticket.save();
            await this.alerts.update(guild, ticket);
        } catch (error) {
            // the thread stays until its conversation is safely stored
            logger.warn({ err: error }, "Could not remove a finished ticket");
            await Ticket.updateOne({ _id: ticket._id }, { deleteAt: new Date(Date.now() + RETRY_DELAY) });
        }
    }

    // warns quiet tickets, closes the ones that stayed quiet and removes finished threads
    async tick(guild: Guild, now = Date.now()) {
        if (this.ticking.has(guild.id)) return;
        this.ticking.add(guild.id);
        try {
            const where = { botId: this.botId, guildId: guild.id };
            for (const due of await Ticket.find({ ...where, deleteAt: { $lte: new Date() } }).select("_id").lean()) {
                await this.remove(guild, due._id);
            }

            const { tickets } = await this.config(guild.id);
            if (!tickets.autoCloseHours) return;
            const limit = tickets.autoCloseHours * 3_600_000;
            const notice = Math.min(tickets.autoCloseWarnMinutes * 60_000, limit / 2);
            for (const ticket of await Ticket.find({ ...where, status: "open", threadDeleted: { $ne: true } })) {
                const idle = now - (ticket.lastActivityAt ?? ticket.createdAt).getTime();
                if (idle < limit - notice) continue;
                try {
                    const thread = await this.threads.find(guild, ticket.channelId);
                    if (!thread) {
                        await Ticket.updateOne({ _id: ticket._id }, { status: "closed", threadDeleted: true, closedByName: "Thread removed" });
                    } else if (!ticket.warnedAt) {
                        // the full notice period always passes between the warning and closing
                        const closesAt = new Date(now + Math.max(notice, limit - idle));
                        if (thread.archived) await thread.setArchived(false);
                        await thread.send({ ...warningCard(ticket, closesAt), allowedMentions: { users: [ticket.userId] } });
                        await Ticket.updateOne({ _id: ticket._id }, { warnedAt: new Date(now), $push: { events: { at: new Date(now), text: "Warned about closing for inactivity" } } });
                    } else if (idle >= limit && now - ticket.warnedAt.getTime() >= notice) {
                        await this.setStatus(guild, ticket.channelId, "close", undefined, "inactivity");
                    }
                } catch (error) {
                    logger.warn({ err: error }, "Could not close a quiet ticket");
                }
            }
        } finally {
            this.ticking.delete(guild.id);
        }
    }

    // anything a person writes in a ticket restarts its quiet timer, and tells the other side
    async onMessage(message: Message) {
        if (!message.inGuild() || message.author.bot || !message.channel.isThread()) return;
        const ticket = await this.touch({ botId: this.botId, channelId: message.channelId });
        if (!ticket || !(await this.config(message.guildId)).tickets.notify) return;
        const others = [...new Set([ticket.userId, ticket.assigneeId])].filter((id) => id && id !== message.author.id);
        if (!others.length) return;
        const ping = await message.channel.send({
            content: `-# 🔔 ${others.map((id) => `<@${id}>`).join(" ")} new message from <@${message.author.id}>`,
            allowedMentions: { users: others },
        });
        // only the newest reminder stays, so the conversation is not buried under them
        const before = await Ticket.findOneAndUpdate({ _id: ticket._id }, { pingMessageId: ping.id });
        if (before?.pingMessageId) await message.channel.messages.delete(before.pingMessageId).catch(() => {});
    }

    private touch(filter: Record<string, unknown>) {
        return Ticket.findOneAndUpdate({ ...filter, status: "open" }, { $set: { lastActivityAt: new Date() }, $unset: { warnedAt: 1 } });
    }

    private async byId(guildId: string, ticketId: string) {
        const ticket = await Ticket.findOne({ _id: ticketId, botId: this.botId, guildId });
        if (!ticket) throw new BotError("That ticket no longer exists.");
        return ticket;
    }

    private async byChannel(guildId: string, channelId: string) {
        const ticket = await Ticket.findOne({ botId: this.botId, guildId, channelId }).select("+transcript");
        if (!ticket) throw new BotError("This is not a ticket.");
        return ticket;
    }

    // a staff member takes a waiting ticket and is added to its thread
    async claim(member: GuildMember, ticketId: string) {
        const { guild } = member;
        const config = await this.config(guild.id);
        if (!isTicketStaff(member, config)) throw new BotError("Only ticket staff can claim tickets.");
        const ticket = await this.byId(guild.id, ticketId);
        if (ticket.userId === member.id && member.id !== guild.ownerId) throw new BotError("You cannot claim your own ticket.");
        const thread = await this.threads.find(guild, ticket.channelId);
        if (!thread) throw new BotError("The ticket thread no longer exists.");

        // matching on "unclaimed" means two people pressing at once cannot both get it
        if (ticket.passedOver.includes(member.id) && !canBypass(member, config)) throw new BotError("The person who opened this ticket asked for a different staff member.");
        const claimed = await Ticket.findOneAndUpdate(
            { _id: ticket._id, status: "open", assigneeId: "" },
            { assigneeId: member.id, assigneeName: member.user.tag, lastActivityAt: new Date(), $unset: { warnedAt: 1 }, $push: { events: { at: new Date(), text: `Claimed by ${member.user.tag}` } } },
            { returnDocument: "after" },
        );
        if (!claimed) throw new BotError("This ticket is already claimed or no longer open.");

        await thread.members.add(member.id);
        await thread.send({ ...noticeCard(`🙋 <@${member.id}> claimed this ticket and will help you.`, 0x5b66f4, [anotherButton(claimed.id)]), allowedMentions: { users: [claimed.userId] } });
        await this.alerts.update(guild, claimed);
        await logEvent(this.botId, guild, "tickets", `${member.user.tag} claimed ticket #${claimed.number}.`);
        return `You claimed ticket #${claimed.number}: <#${thread.id}>`;
    }

    // hands a ticket to someone else, or releases it; only its claimer or someone with bypass may
    private async move(member: GuildMember, ticket: InstanceType<typeof Ticket>, target: GuildMember | null) {
        const { guild } = member;
        const config = await this.config(guild.id);
        if (!canHandle(member, config, ticket.assigneeId)) throw new BotError("Only the person who claimed this ticket can do that.");
        if (ticket.status !== "open") throw new BotError("Only an open ticket can change hands.");
        if (target && (target.user.bot || !isTicketStaff(target, config))) throw new BotError("Tickets can only be assigned to staff.");
        if (target?.id === ticket.userId) throw new BotError("A ticket cannot be given to the person who opened it.");
        if (target && ticket.passedOver.includes(target.id) && !canBypass(member, config)) {
            throw new BotError("The person who opened this ticket asked for someone other than them.");
        }

        const thread = await this.threads.find(guild, ticket.channelId);
        const previous = ticket.assigneeId;
        ticket.assigneeId = target?.id ?? "";
        ticket.assigneeName = target?.user.tag ?? "";
        ticket.lastActivityAt = new Date();
        ticket.warnedAt = undefined;
        ticket.events.push({ at: new Date(), text: target ? `Transferred to ${target.user.tag} by ${member.user.tag}` : `Released by ${member.user.tag}` });
        await ticket.save();

        if (thread) {
            if (target) {
                await thread.members.add(target.id);
                await thread.send(noticeCard(`🙋 <@${target.id}> now handles this ticket.`));
            }
            // the previous claimer leaves the thread unless the dashboard lets them see every ticket
            const old = previous && previous !== target?.id && previous !== ticket.userId
                ? await guild.members.fetch(previous).catch(() => null) : null;
            if (old && !canBypass(old, config)) await thread.members.remove(old.id).catch(() => {});
        }
        await this.alerts.update(guild, ticket);
        await logEvent(this.botId, guild, "tickets", `${member.user.tag} ${target ? `assigned ticket #${ticket.number} to ${target.user.tag}` : `released ticket #${ticket.number}`}.`);
        return target ? `Ticket #${ticket.number} is assigned to <@${target.id}>.` : `Ticket #${ticket.number} is waiting to be claimed again.`;
    }

    // the opener sends their ticket back to the queue for someone else
    async another(member: GuildMember, ticketId: string) {
        const { guild } = member;
        const ticket = await this.byId(guild.id, ticketId);
        if (ticket.userId !== member.id) throw new BotError("Only the person who opened this ticket can ask for someone else.");
        if (ticket.status !== "open") throw new BotError("This ticket is no longer open.");
        const previous = ticket.assigneeId;
        if (!previous) throw new BotError("Nobody has claimed this ticket yet. Staff have already been told about it.");

        // matching on the same claimer means a double click only counts once
        const freed = await Ticket.findOneAndUpdate(
            { _id: ticket._id, assigneeId: previous },
            { assigneeId: "", assigneeName: "", $addToSet: { passedOver: previous }, $push: { events: { at: new Date(), text: `${member.user.tag} asked for a different staff member than ${ticket.assigneeName}` } } },
            { returnDocument: "after" },
        );
        if (!freed) throw new BotError("This ticket just changed hands.");

        const config = await this.config(guild.id);
        const thread = await this.threads.find(guild, ticket.channelId);
        if (thread) {
            await thread.send(noticeCard("🔁 Another staff member has been asked to take over."));
            const old = await guild.members.fetch(previous).catch(() => null);
            if (old && old.id !== ticket.userId && !canBypass(old, config)) await thread.members.remove(old.id).catch(() => {});
        }
        await this.alerts.update(guild, freed);
        const nudgeMessageId = await this.alerts.nudge(guild, freed, `🔁 Ticket #${freed.number} needs a different staff member.`);
        await Ticket.updateOne({ _id: freed._id }, { nudgeMessageId });
        await logEvent(this.botId, guild, "tickets", `${member.user.tag} asked for another staff member on ticket #${freed.number}.`);
        return "Done. Another staff member will pick this up.";
    }

    // the menu shown to whoever pressed Transfer
    private async transferMenu(member: GuildMember, ticketId: string) {
        const ticket = await this.byId(member.guild.id, ticketId);
        if (!canHandle(member, await this.config(member.guild.id), ticket.assigneeId)) {
            throw new BotError("Only the person who claimed this ticket, or someone with ticket bypass, can transfer it.");
        }
        const menu = new UserSelectMenuBuilder().setCustomId(`ticket:pick:${ticket.id}`).setPlaceholder("Pick a staff member");
        return { content: `Who should take over ticket #${ticket.number}?`, components: [new ActionRowBuilder<UserSelectMenuBuilder>().addComponents(menu)] };
    }

    async onPick(interaction: UserSelectMenuInteraction) {
        if (!interaction.inCachedGuild()) throw new BotError("Use this inside the server.");
        const { guild, member } = interaction;
        const target = await guild.members.fetch(interaction.values[0]).catch(() => null);
        if (!target) throw new BotError("That person is not in this server.");
        return this.move(member, await this.byId(guild.id, interaction.customId.split(":")[2]), target);
    }

    // commands used inside a ticket: claim it yourself, hand it over or release it
    async assign(member: GuildMember, channelId: string, target: GuildMember | null) {
        const ticket = await this.byChannel(member.guild.id, channelId);
        if (target?.id === member.id && !ticket.assigneeId) return this.claim(member, ticket.id);
        return this.move(member, ticket, target);
    }

    // whether new tickets may be handed to this staff member
    async setAvailable(member: GuildMember, available: boolean) {
        if (!isTicketStaff(member, await this.config(member.guild.id))) throw new BotError("Only staff can do that.");
        await Member.updateOne({ botId: this.botId, guildId: member.guild.id, userId: member.id }, { ticketsAway: !available }, { upsert: true });
        return available ? "You will be given new tickets." : "You will not be given new tickets.";
    }

    private async handled(member: GuildMember, channelId: string) {
        const ticket = await this.byChannel(member.guild.id, channelId);
        if (!canHandle(member, await this.config(member.guild.id), ticket.assigneeId)) {
            throw new BotError("Only the person who claimed this ticket can do that.");
        }
        return ticket;
    }

    // the conversation so far as a text file
    async transcript(member: GuildMember, channelId: string) {
        const reader = hasPermission(toAccessMember(member), await this.config(member.guild.id), "tickets.transcripts");
        const ticket = reader ? await this.byChannel(member.guild.id, channelId) : await this.handled(member, channelId);
        const thread = await this.threads.find(member.guild, channelId);
        const saved = thread ? toText(ticket, await readMessages(thread)) : ticket.transcript;
        if (!saved) throw new BotError("There is nothing to save yet.");
        return { content: `Transcript of ticket #${ticket.number}.`, files: [new AttachmentBuilder(Buffer.from(saved), { name: `ticket-${ticket.number}.txt` })] };
    }

    // adds another person to a ticket
    async addMember(member: GuildMember, channelId: string, target: GuildMember) {
        await this.handled(member, channelId);
        const thread = await this.threads.find(member.guild, channelId);
        if (!thread) throw new BotError("This is not a ticket.");
        await thread.members.add(target.id);
        return `Added <@${target.id}>.`;
    }

    // routes every ticket button
    async onButton(interaction: ButtonInteraction, _client: Client<true>) {
        if (!interaction.inCachedGuild()) throw new BotError("Use this inside the server.");
        const { guild, member, channelId } = interaction;
        const [, action, ticketId, stars] = interaction.customId.split(":");

        if (action === "open") return this.open(member);
        if (action === "claim") return this.claim(member, ticketId);
        if (action === "transfer") return this.transferMenu(member, ticketId);
        if (action === "another") return this.another(member, ticketId);
        if (action === "keep") {
            await this.touch({ _id: ticketId, botId: this.botId, channelId });
            return "This ticket stays open.";
        }
        if (action === "release") return this.move(member, await this.byId(guild.id, ticketId), null);
        if (action === "rate") {
            const ticket = await Ticket.findOneAndUpdate(
                { _id: ticketId, botId: this.botId, userId: member.id, channelId, status: { $ne: "open" } },
                { rating: Number(stars), deleteAt: new Date(Date.now() + RATED_DELAY), $push: { events: { at: new Date(), text: `Rated ${stars}/5 by ${member.user.tag}` } } },
                { returnDocument: "after" },
            );
            if (!ticket) throw new BotError("Only the person who opened the ticket can rate it, once it is finished.");
            await this.alerts.update(guild, ticket);
            await logEvent(this.botId, guild, "tickets", `${member.user.tag} rated ticket #${ticket.number}: ${stars}/5.`);
            // the minute timer is quicker than the regular sweep, which still covers a restart
            setTimeout(() => void this.remove(guild, ticket._id).catch(() => {}), RATED_DELAY + 500).unref();
            return "⭐ Thanks for your review. This ticket will be deleted in a minute.";
        }
        return this.setStatus(guild, channelId, action as TicketAction, member);
    }
}

export default TicketService;
