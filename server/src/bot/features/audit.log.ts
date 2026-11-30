// Importing modules
import { AuditLogEvent, Guild, GuildAuditLogsEntry, PermissionsBitField } from "discord.js";
import TempRoom from "../../shared/models/tempRoom.model.js";
import configStore from "../core/config.store.js";
import logEvent, { LogCard, who } from "../core/log.service.js";

// "ChannelOverwriteUpdate" reads as "Channel overwrite update"
const words = (text: string) => text.replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const VERBS = { Create: ["created", "added"], Delete: ["deleted", "removed"], Update: ["updated", "changed"], All: ["changed", "changed"] } as const;
// what the bot's own commands already write to the log
const OWN = /^(Member(Kick|BanAdd|BanRemove|Update|Move|Disconnect)|ChannelOverwrite|Thread)/;

const show = (value: unknown): string => {
    if (value === undefined || value === null || value === "") return "none";
    if (Array.isArray(value)) return value.map((item) => (item as { name?: string }).name ?? String(item)).join(", ") || "none";
    return String(typeof value === "object" ? JSON.stringify(value) : value).slice(0, 200);
};
const flags = (bits: bigint) => new PermissionsBitField(bits).toArray().map(words).join(", ");

// turns the changes of an entry into one line each
function changed(key: string, old: unknown, next: unknown): [string, string][] {
    if (key === "$add" || key === "$remove") {
        const roles = (next as { id: string }[]).map((role) => `<@&${role.id}>`).join(", ");
        return [[key === "$add" ? "Added" : "Removed", roles]];
    }
    // permissions are numbers of bits, so only the difference is worth showing
    if (key === "permissions" || key === "allow" || key === "deny") {
        const [before, after] = [BigInt((old as string) ?? 0), BigInt((next as string) ?? 0)];
        const label = key === "permissions" ? "Permissions" : key === "allow" ? "Allowed" : "Denied";
        const lines: [string, string][] = [];
        if (after & ~before) lines.push([`${label} added`, flags(after & ~before)]);
        if (before & ~after) lines.push([`${label} removed`, flags(before & ~after)]);
        return lines;
    }
    const label = capital(words(key));
    if (old === undefined) return [[label, show(next)]];
    if (next === undefined) return [[label, show(old)]];
    return [[label, `${show(old)} → ${show(next)}`]];
}

// what Discord's audit log says happened, posted as a card with who did it
async function onAudit(botId: string, entry: GuildAuditLogsEntry, guild: Guild) {
    const event = AuditLogEvent[entry.action];
    const { general, clock, tickets } = await configStore.get(botId, guild.id);
    if (!event || !general.logServer || !general.logChannelId) return;

    const byBot = entry.executorId === guild.client.user.id;
    const targetId = entry.targetId ?? "";
    if (byBot && OWN.test(event)) return;
    // temporary rooms have their own entry, and clock channels rename themselves all day
    if (entry.reason?.startsWith("Temporary room") || entry.reason === "Deleted by room owner") return;
    if (byBot && (clock.channels.some((item) => item.id === targetId) || await TempRoom.exists({ botId, channelId: targetId }))) return;
    const channel = guild.channels.cache.get(targetId);
    // ticket threads stay private
    if (event.startsWith("Thread") && (!channel || (channel.isThread() && channel.parentId === tickets.channelId))) return;

    const subject = event.startsWith("Member") || event === "BotAdd"
        ? await guild.client.users.fetch(targetId).catch(() => null)
        : null;
    const by = entry.executorId ? await guild.client.users.fetch(entry.executorId).catch(() => null) : null;

    const fields: LogCard["fields"] = [];
    const named = (entry.target as { name?: string } | null)?.name ?? entry.changes.find((item) => item.key === "name")?.old;
    if (subject) fields.push(["User", who(subject)]);
    else if (event.startsWith("Channel") || event.startsWith("Thread")) fields.push(["Channel", channel ? `${channel.name} (<#${targetId}>)` : show(named)]);
    else if (event.startsWith("Role")) fields.push(["Role", guild.roles.cache.has(targetId) ? `<@&${targetId}>` : show(named)]);
    else if (named) fields.push(["Name", show(named)]);
    if (event.startsWith("ChannelOverwrite")) {
        const extra = entry.extra as { id?: string } | null;
        if (extra?.id) fields.push(["For", guild.roles.cache.has(extra.id) ? `<@&${extra.id}>` : `<@${extra.id}>`]);
    }
    const count = (entry.extra as { count?: number } | null)?.count;
    if (count) fields.push(["Count", count]);
    for (const change of entry.changes) fields.push(...changed(change.key, change.old, change.new));
    if (targetId) fields.push(["ID", `\`${targetId}\``]);
    if (entry.reason) fields.push(["Reason", entry.reason]);

    const [verb, tone] = VERBS[entry.actionType];
    const special: Record<string, string> = {
        MemberRoleUpdate: "User roles updated", MemberKick: "User kicked", MemberBanAdd: "User banned", MemberBanRemove: "User unbanned",
        MemberMove: "Voice users moved", MemberDisconnect: "Voice users disconnected", MessageBulkDelete: "Messages bulk deleted", BotAdd: "Bot added",
    };
    const title = special[event] ?? `${capital(words(event.replace(/(Create|Delete|Update)$/, "")).replace("overwrite", "permissions"))} ${verb}`;
    await logEvent(botId, guild, "server", { title, tone: event === "MemberKick" || event === "MemberBanAdd" ? "removed" : tone, fields: fields.slice(0, 25), user: subject, by });
}

export default onAudit;
