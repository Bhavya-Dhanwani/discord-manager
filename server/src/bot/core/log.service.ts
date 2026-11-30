// Importing modules
import { EmbedBuilder, Guild, MessageFlags, User } from "discord.js";
import Log from "../../shared/models/log.model.js";
import logger from "../../shared/config/logger.config.js";
import configStore from "./config.store.js";
import { logsFor } from "../../shared/dao/database.store.js";

export type LogCategory = "moderation" | "security" | "voice" | "tickets" | "members" | "dashboard" | "messages" | "server";

// green for something new, red for something gone, orange for a change, blue for a move
const TONES = { added: 0x43b581, removed: 0xed4245, changed: 0xf0a132, moved: 0x3498db, plain: 0x99aab5 };

export interface LogCard {
    title: string;
    tone: keyof typeof TONES;
    fields: [label: string, value: string | number][];
    // longer text under its own heading, such as a message before and after an edit
    sections?: [heading: string, body: string][];
    // whom it is about, shown as the picture
    user?: User | null;
    // who did it, shown in the footer
    by?: User | null;
}

// a person by name and mention, which still reads well after they leave
const who = (user: { id: string; username?: string }) => `@${user.username ?? "unknown"} (<@${user.id}>)`;

const TITLES: Record<LogCategory, [string, keyof typeof TONES]> = {
    moderation: ["Moderation", "removed"], security: ["Security", "changed"], voice: ["Voice", "moved"], tickets: ["Tickets", "added"],
    members: ["Members", "plain"], dashboard: ["Dashboard", "moved"], messages: ["Messages", "changed"], server: ["Server", "changed"],
};

function render(entry: LogCard) {
    const lines = entry.fields.map(([label, value]) => `> **${label}:** ${String(value).replace(/\n/g, " ")}`);
    const sections = (entry.sections ?? []).map(([heading, body]) => `**${heading}**\n${body.slice(0, 1500) || "(no text)"}`);
    const embed = new EmbedBuilder().setColor(TONES[entry.tone]).setTitle(entry.title.slice(0, 256))
        .setDescription([lines.join("\n"), ...sections].filter(Boolean).join("\n\n").slice(0, 4096) || null).setTimestamp();
    if (entry.user) embed.setThumbnail(entry.user.displayAvatarURL());
    if (entry.by) embed.setFooter({ text: `@${entry.by.username}`, iconURL: entry.by.displayAvatarURL() });
    return embed;
}

// the same entry as plain text, for the dashboard
const flatten = (entry: LogCard) => [
    entry.title,
    ...entry.fields.map(([label, value]) => `${label}: ${value}`),
    ...(entry.sections ?? []).map(([heading, body]) => `${heading}: ${body}`),
    entry.by ? `By @${entry.by.username}` : "",
].filter(Boolean).join("\n");

// records an event in the activity feed and mirrors it to the log channel if one is set
async function logEvent(botId: string, guild: Guild, category: LogCategory, message: string | LogCard) {
    try {
        const entry = { botId, guildId: guild.id, category, message: typeof message === "string" ? message : flatten(message) };
        // an entry is never lost: if the bot's own database fails, it is kept in the platform's
        await logsFor(botId).then((model) => model.create(entry)).catch(async (error) => {
            logger.warn({ err: error }, "Could not write to the bot's log database");
            await Log.create(entry);
        });

        // ticket events stay in the ticket alerts channel and the dashboard, never the general log
        if (category === "tickets") return;
        const { general } = await configStore.get(botId, guild.id);
        if (general.quietLogs.includes(category)) return;
        const channel = general.logChannelId ? guild.channels.cache.get(general.logChannelId) : null;
        if (channel?.isTextBased()) {
            const [title, tone] = TITLES[category];
            const entry = typeof message === "string" ? { title, tone, fields: [], sections: undefined } : message;
            const embed = render(entry);
            if (typeof message === "string") embed.setDescription(`> ${message.slice(0, 4000).replace(/\n/g, "\n> ")}`);
            // a log is for reading later, so it never rings anyone's phone
            await channel.send({ embeds: [embed], allowedMentions: { parse: [] }, flags: MessageFlags.SuppressNotifications });
        }
    } catch (error) {
        // logging must never break the action being logged
        logger.warn(error, "Could not write activity log");
    }
}

export { who, render };
export default logEvent;
