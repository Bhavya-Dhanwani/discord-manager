// Importing modules
import {
    ActionRowBuilder, ButtonBuilder, ButtonStyle, ContainerBuilder, MediaGalleryBuilder, MessageFlags,
    SeparatorBuilder, TextDisplayBuilder,
} from "discord.js";
import type { GuildConfig } from "../../shared/schemas/guildConfig.schema.js";
import type { Picture } from "../../shared/utils/picture.util.js";

export interface CardTicket {
    id: string;
    number: number;
    guildId: string;
    userId: string;
    channelId: string;
    type: string;
    subject: string;
    status: string;
    assigneeId: string;
    assigneeName: string;
    rating?: number | null;
    createdAt: Date;
    updatedAt: Date;
    threadDeleted?: boolean | null;
}

const STYLES = { primary: ButtonStyle.Primary, secondary: ButtonStyle.Secondary, success: ButtonStyle.Success, danger: ButtonStyle.Danger };
const STATES = {
    waiting: { color: 0xe6ad45, label: "🟡 Waiting" },
    claimed: { color: 0x5b66f4, label: "🔵 In progress" },
    resolved: { color: 0x3ecf8e, label: "🟢 Resolved" },
    closed: { color: 0x6b7280, label: "⚫ Closed" },
};

const button = (customId: string, label: string, style = ButtonStyle.Secondary) =>
    new ButtonBuilder().setCustomId(customId).setLabel(label).setStyle(style);
const row = (...buttons: ButtonBuilder[]) => new ActionRowBuilder<ButtonBuilder>().addComponents(buttons);
const text = (content: string) => new TextDisplayBuilder().setContent(content);
const message = (container: ContainerBuilder) => ({ flags: MessageFlags.IsComponentsV2 as const, components: [container] });
const stars = (rating: number) => `${"★".repeat(rating)}${"☆".repeat(5 - rating)}  (${rating}/5)`;
const when = (date: Date) => `<t:${Math.floor(date.getTime() / 1000)}:R>`;
const rule = () => new SeparatorBuilder();
// "• **Label:** value" lines, the way every card lists its facts
const facts = (...lines: [label: string, value: string | false][]) => lines.filter(([, value]) => value).map(([label, value]) => `• **${label}:** ${value}`).join("\n");
// the line under a card's heading
const tag = (number: number, state: string) => `-# 🆔 \`TKT-${String(number).padStart(4, "0")}\`  •  Status: ${state}`;
const quote = (subject: string, most: number) => subject.slice(0, most).split("\n").map((line) => `> ${line}`).join("\n");

// the public support message with one button per kind of ticket
function panelCard(settings: GuildConfig["tickets"], banner: Picture | null) {
    const container = new ContainerBuilder().setAccentColor(0x5b66f4);
    if (banner) container.addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ media: { url: banner.url } }));
    container.addTextDisplayComponents(
        text(`## ${settings.panelTitle}\n${settings.panelDescription}`),
        text(`**Choose the right option:**\n${settings.types.map((type) => `• ${type.emoji} **${type.label}** — ${type.description || "Open a ticket"}`).join("\n")}`),
        text("A staff member will help you as soon as possible. Please describe your issue clearly and be respectful. 🙌"),
    );
    // the buttons sit under the card, where they stand out
    const buttons = row(...settings.types.map((type, index) => {
        const item = button(`ticket:new:${index}`, type.label, STYLES[type.color]);
        return type.emoji ? item.setEmoji(type.emoji) : item;
    }));
    return { flags: MessageFlags.IsComponentsV2 as const, components: [container, buttons], files: banner?.files ?? [] };
}

// lets the opener swap out the staff member handling their ticket
const anotherButton = (ticketId: string) => button(`ticket:another:${ticketId}`, "Ask for another staff member");

// the first message inside a new ticket
function welcomeCard(ticket: { id: string; userId: string; number: number; type: string; subject: string }) {
    const container = new ContainerBuilder().setAccentColor(0x5b66f4)
        .addTextDisplayComponents(text(`## 🎫 ${ticket.type} Ticket\n${tag(ticket.number, "🟡 Waiting")}`))
        .addSeparatorComponents(rule())
        .addTextDisplayComponents(text(`👋 Hello <@${ticket.userId}>, thanks for reaching out.`));
    if (ticket.subject) container.addTextDisplayComponents(text(`### 📝 Your question\n${quote(ticket.subject, 1500)}`));
    container.addSeparatorComponents(rule())
        .addTextDisplayComponents(text("### 📌 What happens next\n• A staff member claims this ticket and replies here.\n• Add any details or screenshots while you wait.\n• Press **Mark as resolved** once you are sorted."))
        .addSeparatorComponents(rule())
        .addActionRowComponents(row(
            button("ticket:resolve", "Mark as resolved", ButtonStyle.Success).setEmoji("✅"),
            anotherButton(ticket.id).setEmoji("🔁"),
            button("ticket:close", "Close ticket", ButtonStyle.Danger).setEmoji("🔒"),
        ));
    return message(container);
}

// a short notice such as "claimed by" inside a ticket
function noticeCard(content: string, color = 0x5b66f4, buttons: ButtonBuilder[] = []) {
    const container = new ContainerBuilder().setAccentColor(color).addTextDisplayComponents(text(content));
    if (buttons.length) container.addActionRowComponents(row(...buttons));
    return message(container);
}

// asks the opener for a review, inside the ticket only, once it is resolved or closed
function reviewCard(ticket: { id: string; userId: string }, actor: string, outcome: "resolved" | "closed", deleteAt: Date) {
    const resolved = outcome === "resolved";
    const style = [ButtonStyle.Danger, ButtonStyle.Danger, ButtonStyle.Secondary, ButtonStyle.Success, ButtonStyle.Success];
    const container = new ContainerBuilder().setAccentColor(resolved ? 0x3ecf8e : 0xf0655d)
        .addTextDisplayComponents(text(`## ${resolved ? "✅ Ticket resolved" : "🔒 Ticket closed"}\n${resolved ? "Resolved" : "Closed"} by ${actor}.`))
        .addSeparatorComponents(new SeparatorBuilder())
        .addTextDisplayComponents(text(`### ⭐ <@${ticket.userId}>, how was the help?`))
        .addActionRowComponents(row(...style.map((tone, index) => button(`ticket:rate:${ticket.id}:${index + 1}`, `${index + 1} ★`, tone))))
        .addSeparatorComponents(new SeparatorBuilder())
        .addTextDisplayComponents(text(`-# 🗑️ This ticket is deleted a minute after you rate it, or ${when(deleteAt)} without a rating. The transcript is already saved.`))
        .addActionRowComponents(row(button("ticket:reopen", "Reopen").setEmoji("🔓"), button("ticket:delete", "Delete now", ButtonStyle.Danger)));
    return message(container);
}

// posted before a quiet ticket closes itself
function warningCard(ticket: { id: string; userId: string }, closesAt: Date) {
    return noticeCard(
        `### ⏰ This ticket is about to close\n<@${ticket.userId}>, nobody has written here for a while. It closes automatically ${when(closesAt)}. Send a message or press the button to keep it open.`,
        0xe6ad45, [button(`ticket:keep:${ticket.id}`, "Keep it open", ButtonStyle.Success).setEmoji("✋")],
    );
}

// the staff card in the alerts channel describing one ticket
function alertCard(ticket: CardTicket, ping: string[] = []) {
    const key = ticket.status === "open" ? (ticket.assigneeId ? "claimed" : "waiting") : ticket.status as "resolved" | "closed";
    const state = STATES[key] ?? STATES.closed;
    const container = new ContainerBuilder().setAccentColor(state.color)
        .addTextDisplayComponents(text([`## 🚨 Ticket Alert  •  ${ticket.type}`, tag(ticket.number, state.label), ping.map((id) => `<@&${id}>`).join(" ")].filter(Boolean).join("\n")));
    if (ticket.subject) container.addSeparatorComponents(rule()).addTextDisplayComponents(text(`### 📝 Question\n${quote(ticket.subject, 800)}`));
    container.addSeparatorComponents(rule())
        .addTextDisplayComponents(text(`### 📌 Details\n${facts(
            ["Type", ticket.type], ["Member", `<@${ticket.userId}>`], ["Assigned staff", ticket.assigneeId ? `<@${ticket.assigneeId}>` : "Nobody yet"],
            ["Review", Boolean(ticket.rating) && stars(ticket.rating!)],
        )}`))
        .addSeparatorComponents(rule())
        .addTextDisplayComponents(text(`### 🕒 Activity\n${facts(["Created", when(ticket.createdAt)], ["Last activity", when(ticket.updatedAt)])}`));

    const open = new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel("Open ticket")
        .setURL(`https://discord.com/channels/${ticket.guildId}/${ticket.channelId}`);
    if (ticket.threadDeleted) {
        container.addTextDisplayComponents(text("-# 🗑️ Thread removed. The transcript is saved."));
        return message(container);
    }
    const buttons = ticket.status !== "open" ? [open] : ticket.assigneeId
        ? [
            button(`ticket:claimed:${ticket.id}`, `Claimed by ${ticket.assigneeName}`.slice(0, 80)).setDisabled(true),
            button(`ticket:transfer:${ticket.id}`, "Transfer", ButtonStyle.Primary),
            button(`ticket:release:${ticket.id}`, "Release"),
            open,
        ]
        : [button(`ticket:claim:${ticket.id}`, "Claim ticket", ButtonStyle.Primary), open];
    container.addActionRowComponents(row(...buttons));
    return message(container);
}

export { anotherButton, panelCard, welcomeCard, noticeCard, reviewCard, warningCard, alertCard };
