// Importing modules
import { AttachmentBuilder, ContainerBuilder, FileBuilder, Guild, MessageFlags, SeparatorBuilder, TextDisplayBuilder } from "discord.js";
import configStore from "../core/config.store.js";
import logger from "../../shared/config/logger.config.js";
import privateChannel from "./ticket.channels.js";
import { grantedTargets } from "./ticket.access.js";
import { Line, TranscriptTicket, toHtml, toText } from "./ticket.transcript.js";

// half of the largest upload every server allows, one per file
const MAX_BYTES = 4_000_000;

export type ArchiveTicket = TranscriptTicket & { userId: string; assigneeId: string; createdAt: Date; archiveMessageId: string };

const STATUS: Record<string, [label: string, color: number]> = {
    open: ["🔵 In progress", 0x5b66f4], resolved: ["🟢 Resolved", 0x3ecf8e], closed: ["🔴 Closed", 0xf0655d],
};
const text = (content: string) => new TextDisplayBuilder().setContent(content);
const time = (date: Date) => `<t:${Math.floor(date.getTime() / 1000)}:f>`;

// the summary card with both transcript files attached underneath
function archiveCard(ticket: ArchiveTicket, lines: Line[]) {
    const [status, color] = STATUS[ticket.status] ?? STATUS.closed;
    const base = `ticket-${String(ticket.number).padStart(4, "0")}`;
    const people = [...new Set(lines.filter((line) => !line.bot).map((line) => line.userId))];
    const attachments = lines.reduce((sum, line) => sum + line.files.length, 0);
    const rating = ticket.rating ? `${"⭐".repeat(ticket.rating)} (${ticket.rating}/5)` : "*Not rated*";
    const events = ticket.events.slice(-10).map((event) => `- ${time(event.at ?? ticket.createdAt)} ${event.text}`);

    const container = new ContainerBuilder().setAccentColor(color)
        .addTextDisplayComponents(text(`## 📜 Ticket Transcript Archive\n-# ${ticket.type}${ticket.subject ? ` • ${ticket.subject.replace(/\s+/g, " ").slice(0, 80)}` : ""}`))
        .addSeparatorComponents(new SeparatorBuilder())
        .addTextDisplayComponents(text(`**ID:** \`${base}\` • **Status:** ${status} • **Rating:** ${rating}`));
    if (ticket.subject) container.addTextDisplayComponents(text(`### 📝 Inquiry\n>>> ${ticket.subject.slice(0, 800)}`));
    container.addSeparatorComponents(new SeparatorBuilder())
        .addTextDisplayComponents(text([
            "### 📌 Summary",
            `- **Category:** ${ticket.type}`,
            `- **Opened by:** <@${ticket.userId}>`,
            `- **Handled by:** ${ticket.assigneeId ? `<@${ticket.assigneeId}>` : "Nobody"}`,
            `- **People who wrote:** ${people.length ? people.slice(0, 10).map((id) => `<@${id}>`).join(" ") : "Nobody"}`,
            `- **Messages:** ${lines.length} message(s)`,
            `- **Attachments:** ${attachments} file(s)`,
        ].join("\n")))
        .addSeparatorComponents(new SeparatorBuilder())
        .addTextDisplayComponents(text([`### 🕒 Timeline`, `- **Created:** ${time(ticket.createdAt)}`, ...events].join("\n").slice(0, 1500)))
        .addFileComponents(new FileBuilder().setURL(`attachment://${base}.html`), new FileBuilder().setURL(`attachment://${base}.txt`));

    const files = ([["html", toHtml(ticket, lines)], ["txt", toText(ticket, lines)]] as const).map(([kind, body]) =>
        new AttachmentBuilder(Buffer.from(body).subarray(0, MAX_BYTES), { name: `${base}.${kind}` }));
    return { flags: MessageFlags.IsComponentsV2 as const, components: [container], files, allowedMentions: { parse: [] } };
}

/**
 * The transcript channel. Only people with ticket bypass can read it, because it holds private conversations.
 */
class TicketArchive {
    constructor(private botId: string) {}

    private async channel(guild: Guild) {
        const config = await configStore.get(this.botId, guild.id);
        return privateChannel(this.botId, guild, "transcriptChannelId", "ticket-transcripts", grantedTargets(guild, config, ["tickets.bypass", "tickets.transcripts"]));
    }

    prepare(guild: Guild) {
        return this.channel(guild);
    }

    // keeps one up to date entry per ticket; returns its message id, or "" if it could not be saved
    async save(guild: Guild, ticket: ArchiveTicket, lines: Line[]) {
        try {
            const channel = await this.channel(guild);
            const card = archiveCard(ticket, lines);
            if (ticket.archiveMessageId) {
                const edited = await channel.messages.edit(ticket.archiveMessageId, { ...card, embeds: [], attachments: [] }).then(() => true, () => false);
                if (edited) return ticket.archiveMessageId;
            }
            return (await channel.send(card)).id;
        } catch (error) {
            logger.warn({ err: error }, "Could not save a ticket transcript");
            return "";
        }
    }
}

export default TicketArchive;
