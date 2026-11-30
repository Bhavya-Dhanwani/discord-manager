// Importing modules
import { AttachmentBuilder, Guild } from "discord.js";
import { formsFor } from "../../shared/dao/database.store.js";
import configStore from "../core/config.store.js";
import BotError from "../core/errors.js";
import type { Form } from "../../shared/schemas/forms.schema.js";

// the most answer sheets one export holds
const LIMIT = 2000;

export type ResultFormat = "view" | "csv" | "html";

export interface ResultFilter {
    userId?: string;
    // everyone who holds this role
    roleId?: string;
    status?: string;
    days?: number;
    // only this many of the newest; 0 for all
    recent?: number;
}

export interface ResultRow {
    id: string;
    userId: string;
    userName: string;
    status: string;
    reviewer: string;
    reason: string;
    messageUrl: string;
    createdAt: Date;
    answers: { label: string; value: string }[];
}

// the form with this name or id; the name may be left out while there is only one
async function findForm(botId: string, guildId: string, wanted = ""): Promise<Form> {
    const { list } = (await configStore.get(botId, guildId)).forms;
    const key = wanted.trim().toLowerCase();
    const form = key ? list.find((item) => item.id === key || item.name.toLowerCase() === key) : list.length === 1 ? list[0] : undefined;
    if (form) return form;
    throw new BotError(list.length ? `Name one of these forms: ${list.map((item) => item.name).join(", ")}` : "There are no forms yet. Make one in the dashboard.");
}

// where this bot keeps its answers
const answerStore = (botId: string) => formsFor(botId).catch(() => {
    throw new BotError("The forms database cannot be reached. Check its address on the Your bots page.");
});

// remembers that these answers are now in a file, so deleting them loses nothing
async function markExported(botId: string, ids: string[]) {
    await (await answerStore(botId)).updateMany({ _id: { $in: ids }, botId }, { exportedAt: new Date() });
}

// the newest first
async function formResults(botId: string, guild: Guild, formId: string, filter: ResultFilter = {}): Promise<ResultRow[]> {
    let users = filter.userId ? [filter.userId] : null;
    if (filter.roleId) {
        const members = await guild.members.fetch();
        const holders = [...members.values()].filter((member) => member.roles.cache.has(filter.roleId!)).map((member) => member.id);
        users = users ? users.filter((id) => holders.includes(id)) : holders;
    }
    const found = await (await answerStore(botId)).find({
        botId, guildId: guild.id, formId,
        ...(users && { userId: { $in: users } }),
        ...(filter.status && { status: filter.status as "sent" | "waiting" | "approved" | "rejected" }),
        ...(filter.days && { createdAt: { $gte: new Date(Date.now() - filter.days * 86_400_000) } }),
    }).sort({ createdAt: -1 }).limit(Math.min(filter.recent || LIMIT, LIMIT)).lean();
    return found.map((item) => ({
        id: String(item._id), userId: item.userId!, userName: item.userName!, status: item.status!, reviewer: item.reviewer ?? "", reason: item.reason ?? "",
        messageUrl: item.messageUrl ?? "", createdAt: item.createdAt!,
        answers: item.answers.map((answer) => ({ label: answer.label ?? "", value: answer.value ?? "" })),
    }));
}

// every question that was ever answered, so a changed form loses no column
const questionsOf = (rows: ResultRow[]) => [...new Set(rows.flatMap((row) => row.answers.map((answer) => answer.label)))];

// a leading = + - or @ would run as a formula in a spreadsheet
const cell = (text: string) => `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;

function toCsv(rows: ResultRow[]) {
    const questions = questionsOf(rows);
    const table = rows.map((row) => [
        row.createdAt.toISOString(), row.userName, row.userId, row.status, row.reviewer, row.reason,
        ...questions.map((question) => row.answers.find((answer) => answer.label === question)?.value ?? ""),
        row.messageUrl,
    ]);
    // the mark at the start lets spreadsheets read the file as UTF-8
    return `﻿${[["Sent", "Member", "Member ID", "Status", "Reviewer ID", "Reason", ...questions, "Message"], ...table].map((line) => line.map(cell).join(",")).join("\r\n")}`;
}

const escape = (text: string) => text.replace(/[&<>"']/g, (mark) => `&#${mark.charCodeAt(0)};`);

const STYLE = `:root{color-scheme:dark;--bg:#0f1115;--card:#181b22;--line:#2a2f3a;--text:#e8eaf0;--muted:#8d95a5}
@media(prefers-color-scheme:light){:root{color-scheme:light;--bg:#f6f7f9;--card:#fff;--line:#e1e4ea;--text:#16181d;--muted:#667085}}
body{margin:0;background:var(--bg);color:var(--text);font:14px/1.5 system-ui,sans-serif}main{max-width:820px;margin:0 auto;padding:24px 16px}
h1{margin:0 0 4px;font-size:22px}p{margin:0 0 20px;color:var(--muted)}article{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:16px;margin-bottom:12px;break-inside:avoid}
h2{margin:0;font-size:16px}small{display:block;color:var(--muted);margin-bottom:10px}dt{color:var(--muted);margin-top:8px}dd{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}a{color:#7c8cff}`;

// one card for each answer sheet, in a page that opens in any browser
function toHtml(title: string, server: string, rows: ResultRow[]) {
    const cards = rows.map((row) => {
        const answers = row.answers.map((answer) => `<dt>${escape(answer.label)}</dt><dd>${escape(answer.value || "no answer")}</dd>`).join("");
        const extra = [row.reason && `<dt>Reason given</dt><dd>${escape(row.reason)}</dd>`,
            row.messageUrl.startsWith("https://discord.com/") && `<dt>In Discord</dt><dd><a href="${escape(row.messageUrl)}">Open the message</a></dd>`].filter(Boolean).join("");
        return `<article><h2>${escape(row.userName)}</h2><small>${escape(row.userId)} · ${escape(row.createdAt.toISOString().slice(0, 16).replace("T", " "))} UTC · ${escape(row.status)}</small><dl>${answers}${extra}</dl></article>`;
    }).join("");
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(title)}</title><style>${STYLE}</style></head><body><main><h1>${escape(title)}</h1><p>${escape(server)} · ${rows.length} answer sheet(s)</p>${cards}</main></body></html>`;
}

const fileName = (form: Form, extension: string) => `${form.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "form"}-answers.${extension}`;

// a short list to read in Discord
function overview(form: Form, rows: ResultRow[]) {
    const lines = rows.slice(0, 10).map((row) => {
        const answers = row.answers.map((answer) => `> **${answer.label}:** ${(answer.value || "no answer").replace(/\n/g, " ").slice(0, 150)}`).join("\n");
        return `<@${row.userId}> · <t:${Math.floor(row.createdAt.getTime() / 1000)}:R> · ${row.status}${row.messageUrl ? ` · [open](${row.messageUrl})` : ""}\n${answers}`;
    });
    const more = rows.length > 10 ? `\n-# ${rows.length - 10} more. Export a file to see them all.` : "";
    return `**${form.name}**: ${rows.length} answer sheet(s)\n\n${lines.join("\n\n")}`.slice(0, 4000 - more.length) + more;
}

/** The answers asked for, as text to show or as a file. */
async function resultReport(botId: string, guild: Guild, formName: string, filter: ResultFilter, format: ResultFormat) {
    const form = await findForm(botId, guild.id, formName);
    const rows = await formResults(botId, guild, form.id, filter);
    const none = { form, ids: [] as string[], files: [] as AttachmentBuilder[] };
    if (!rows.length) return { ...none, count: 0, text: `No answers to **${form.name}** match that.` };
    if (format === "view") return { ...none, count: rows.length, text: overview(form, rows) };
    const body = format === "csv" ? toCsv(rows) : toHtml(form.name, guild.name, rows);
    return {
        form,
        // the caller marks these exported once the file has reached the person
        ids: rows.map((row) => row.id),
        count: rows.length,
        text: `**${form.name}**: ${rows.length} answer sheet(s) attached.`,
        files: [new AttachmentBuilder(Buffer.from(body), { name: fileName(form, format) })],
    };
}

export { answerStore, markExported, findForm, formResults, toCsv, toHtml, fileName, resultReport };
