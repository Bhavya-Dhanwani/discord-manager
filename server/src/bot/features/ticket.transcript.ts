// Importing modules
import { Collection, Guild, Message, PrivateThreadChannel } from "discord.js";

// ponytail: newest 5000 messages, which keeps a ticket inside one database document
const MAX_MESSAGES = 5000;

export interface Line {
    at: Date;
    author: string;
    userId: string;
    bot: boolean;
    avatar: string;
    color: string;
    text: string;
    cards: { color: string; text: string }[];
    files: { name: string; url: string }[];
}

export interface TranscriptTicket {
    number: number;
    type: string;
    subject: string;
    status: string;
    userName: string;
    assigneeName: string;
    rating?: number | null;
    events: { at?: Date | null; text?: string | null }[];
}

// every piece of text inside the bot's own cards, which have no plain content
function cardText(node: any): string[] {
    if (!node) return [];
    if (Array.isArray(node)) return node.flatMap(cardText);
    return [...(typeof node.content === "string" ? [node.content] : []), ...cardText(node.components)];
}

// turns <@id>, <#id>, <@&id> and timestamps into words a reader understands
function plain(text: string, guild?: Guild) {
    return text
        .replace(/<@!?(\d+)>/g, (_, id) => `@${guild?.members?.cache.get(id)?.user.tag ?? id}`)
        .replace(/<@&(\d+)>/g, (_, id) => `@${guild?.roles?.cache.get(id)?.name ?? id}`)
        .replace(/<#(\d+)>/g, (_, id) => `#${guild?.channels?.cache.get(id)?.name ?? id}`)
        .replace(/<t:(\d+)(?::\w)?>/g, (_, seconds) => stamp(new Date(Number(seconds) * 1000)));
}

const hex = (color: number | null | undefined) => (typeof color === "number" ? `#${color.toString(16).padStart(6, "0")}` : "#5b66f4");

// embeds and the bot's component cards, each as a coloured block of text
function cardsOf(message: Message<true>) {
    const embeds = (message.embeds ?? []).map((embed) => ({
        color: hex(embed.color),
        text: [embed.title && `**${embed.title}**`, embed.description, ...(embed.fields ?? []).map((field) => `**${field.name}:** ${field.value}`)].filter(Boolean).join("\n"),
    }));
    const containers = (message.components ?? []).map((item: any) => item.toJSON?.() ?? item)
        .map((item: any) => ({ color: hex(item.accent_color), text: cardText(item).join("\n") }));
    return [...embeds, ...containers].filter((item) => item.text).map((item) => ({ ...item, text: plain(item.text, message.guild ?? undefined) }));
}

// the whole conversation of a ticket, oldest first
async function readMessages(channel: PrivateThreadChannel): Promise<Line[]> {
    const lines: Line[] = [];
    let before: string | undefined;

    while (lines.length < MAX_MESSAGES) {
        const page: Collection<string, Message<true>> = await channel.messages.fetch({ limit: 100, before });
        for (const message of page.values()) {
            const text = plain(message.content ?? "", channel.guild);
            const cards = cardsOf(message);
            const files = [...message.attachments.values()].map((file) => ({ name: file.name, url: file.url }));
            if (!text && !cards.length && !files.length) continue;
            const color = message.member?.displayHexColor;
            lines.push({
                at: message.createdAt, author: message.member?.displayName ?? message.author.tag, userId: message.author.id,
                bot: Boolean(message.author.bot), avatar: message.author.displayAvatarURL?.({ extension: "png", size: 64 }) ?? "",
                color: color && color !== "#000000" ? color : "#e7e9ee", text, cards, files,
            });
        }
        if (page.size < 100) break;
        before = page.last()!.id;
    }

    return lines.slice(0, MAX_MESSAGES).reverse();
}

function stamp(date: Date) {
    return `${date.toISOString().replace("T", " ").slice(0, 16)} UTC`;
}

const STATUS: Record<string, [label: string, color: string]> = {
    open: ["In progress", "#5b66f4"], resolved: ["Resolved", "#3ecf8e"], closed: ["Closed", "#f0655d"],
};
const statusOf = (ticket: TranscriptTicket) => STATUS[ticket.status] ?? STATUS.closed;

function details(ticket: TranscriptTicket) {
    return [
        ["Category", ticket.type],
        ["Status", statusOf(ticket)[0]],
        ["Opened by", ticket.userName],
        ["Handled by", ticket.assigneeName || "Nobody"],
        ["Rating", ticket.rating ? `${"★".repeat(ticket.rating)}${"☆".repeat(5 - ticket.rating)} ${ticket.rating}/5` : "Not rated"],
    ];
}

const history = (ticket: TranscriptTicket) => ticket.events.map((event) => ({ at: stamp(event.at ?? new Date()), text: event.text ?? "" }));

function toText(ticket: TranscriptTicket, lines: Line[]) {
    return [
        `Ticket #${ticket.number}`,
        ...details(ticket).map(([name, value]) => `${name}: ${value}`),
        ...(ticket.subject ? ["", "Question:", ticket.subject] : []),
        "", "History:", ...history(ticket).map((event) => `[${event.at}] ${event.text}`),
        "", "Conversation:",
        ...lines.map((line) => `[${stamp(line.at)}] ${line.author}: ${[
            line.text, ...line.cards.map((item) => item.text), ...line.files.map((file) => `[file: ${file.name} ${file.url}]`),
        ].filter(Boolean).join("\n    ")}`),
    ].join("\n");
}

const escape = (value: string) => value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
const safeUrl = (url: string) => (/^https:\/\//.test(url) ? escape(url) : "");

// the few Discord styles worth keeping, applied after everything is escaped
function format(value: string) {
    return escape(value)
        .replace(/^(?:&#62;){1,3} ?(.*)$/gm, "<q>$1</q>")
        .replace(/^#{1,3} (.*)$/gm, "<strong class=\"h\">$1</strong>")
        .replace(/^-# (.*)$/gm, "<small>$1</small>")
        .replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>")
        .replace(/`([^`\n]+)`/g, "<code>$1</code>");
}

function attachment(file: { name: string; url: string }) {
    const url = safeUrl(file.url);
    if (!url) return escape(file.name);
    const link = `<a href="${url}" rel="noreferrer">📎 ${escape(file.name)}</a>`;
    return /\.(png|jpe?g|gif|webp)$/i.test(file.name) ? `<img class="shot" src="${url}" alt="${escape(file.name)}">${link}` : link;
}

const STYLE = `:root{color-scheme:dark}body{margin:0;background:#0e1015;color:#e7e9ee;font:15px/1.55 system-ui,"Segoe UI",sans-serif}
main{max-width:820px;margin:0 auto;padding:24px 16px 48px}header.top{border-radius:14px;padding:22px 24px;background:#171a22;border:1px solid #272b37;border-top:5px solid var(--status)}
h1{margin:0;font-size:22px}h2{font-size:13px;text-transform:uppercase;letter-spacing:.06em;color:#8b93ff;margin:28px 0 10px}
.badge{display:inline-block;margin-top:8px;padding:3px 12px;border-radius:99px;background:var(--status);color:#0e1015;font-weight:700;font-size:13px}
dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:18px 0 0}dl div{background:#0e1015;border-radius:10px;padding:10px 12px}dt{font-size:12px;color:#9aa1b0}dd{margin:0;font-weight:600}
ol{list-style:none;margin:0;padding:0 0 0 18px;border-left:2px solid #5b66f4}ol li{padding:4px 0}ol time{margin-right:10px}
time{color:#838a99;font-size:12px}article{display:flex;gap:12px;padding:12px;border-radius:10px}article:hover{background:#171a22}
.avatar{width:40px;height:40px;border-radius:50%;background:#5b66f4;flex:none}.body{min-width:0;flex:1}p{margin:2px 0;white-space:pre-wrap;overflow-wrap:anywhere}
i.tag{font-style:normal;font-size:10px;font-weight:700;background:#5b66f4;color:#fff;border-radius:4px;padding:1px 5px;margin-left:6px}
.card{margin-top:6px;padding:10px 14px;background:#191c25;border-radius:8px;border-left:4px solid;white-space:pre-wrap;overflow-wrap:anywhere}
.h{display:block;font-size:17px}q{display:block;border-left:3px solid #4a5060;padding-left:10px}q:before,q:after{content:""}small{color:#9aa1b0}code{background:#262a36;border-radius:4px;padding:0 5px}
a{color:#8b93ff;display:inline-block;margin-right:10px}.shot{display:block;max-width:100%;max-height:360px;border-radius:8px;margin:8px 0 2px}`;

// a page that opens in any browser and looks like the chat; everything people typed is escaped
function toHtml(ticket: TranscriptTicket, lines: Line[]) {
    const color = statusOf(ticket)[1];
    const rows = lines.map((line) => `<article>${safeUrl(line.avatar) ? `<img class="avatar" src="${safeUrl(line.avatar)}" alt="">` : "<span class=\"avatar\"></span>"}<div class="body">`
        + `<b style="color:${/^#[0-9a-fA-F]{6}$/.test(line.color) ? line.color : "#e7e9ee"}">${escape(line.author)}</b>${line.bot ? "<i class=\"tag\">BOT</i>" : ""} <time>${stamp(line.at)}</time>`
        + (line.text ? `<p>${format(line.text)}</p>` : "")
        + line.cards.map((item) => `<div class="card" style="border-color:${item.color}">${format(item.text)}</div>`).join("")
        + line.files.map(attachment).join("")
        + "</div></article>");
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">`
        + `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src https:"><title>Ticket #${ticket.number} transcript</title>`
        + `<style>${STYLE}</style></head><body style="--status:${color}"><main><header class="top"><h1>📜 Ticket #${ticket.number} · ${escape(ticket.type)}</h1><span class="badge">${statusOf(ticket)[0]}</span>`
        + `<dl>${details(ticket).map(([name, value]) => `<div><dt>${name}</dt><dd>${escape(value)}</dd></div>`).join("")}<div><dt>Messages</dt><dd>${lines.length}</dd></div></dl></header>`
        + (ticket.subject ? `<h2>📝 Question</h2><div class="card" style="border-color:${color}">${escape(ticket.subject)}</div>` : "")
        + `<h2>🕒 Timeline</h2><ol>${history(ticket).map((event) => `<li><time>${event.at}</time>${escape(event.text)}</li>`).join("")}</ol>`
        + `<h2>💬 Conversation</h2>${rows.join("") || "<p>No messages.</p>"}</main></body></html>`;
}

export { readMessages, toText, toHtml };
