// Importing modules
import { ChannelType, Guild, OverwriteType, PermissionFlagsBits as Flag, PermissionsString } from "discord.js";
import BotError from "../core/errors.js";

// the permissions this takes charge of; any other setting on a channel is left as it was
const TEXT: PermissionsString[] = [
    "ViewChannel", "ManageChannels", "SendMessages", "SendMessagesInThreads", "CreatePublicThreads", "CreatePrivateThreads",
    "EmbedLinks", "AttachFiles", "AddReactions", "UseExternalEmojis", "UseExternalStickers", "MentionEveryone", "ManageMessages",
    "ReadMessageHistory", "SendVoiceMessages", "SendPolls", "UseApplicationCommands", "UseEmbeddedActivities",
];
const VOICE: PermissionsString[] = ["Connect", "Speak", "Stream", "UseVAD"];

export type Answers = Partial<Record<PermissionsString, boolean | null>>;

export interface Shape {
    name: string;
    kind: "text" | "voice" | "category";
    // what @everyone and the member role are currently allowed or refused here
    everyoneDenies: (permission: PermissionsString) => boolean;
    memberAllows: (permission: PermissionsString) => boolean;
    tickets?: boolean;
}

const set = (list: PermissionsString[], value: boolean) => Object.fromEntries(list.map((item) => [item, value])) as Answers;

/**
 * What one channel should say once newcomers can only verify and members can take part:
 * `everyone` is refused everything, and `member` follows the template channel, adjusted to what
 * the channel is for. Null means the channel is private to staff and is left alone.
 */
function planFor(channel: Shape, template: Answers): { everyone: Answers; member?: Answers } | null {
    const nothing = set([...TEXT, ...VOICE], false);
    // where a newcomer reads how to verify
    if (channel.kind !== "category" && /verif/i.test(channel.name)) {
        return { everyone: { ...nothing, ViewChannel: true, ReadMessageHistory: true } };
    }
    if (channel.everyoneDenies("ViewChannel") && !channel.memberAllows("ViewChannel")) return null;

    // a counter that nobody may join stays that way
    const locked = channel.kind === "voice" && channel.everyoneDenies("Connect") && !channel.memberAllows("Connect");
    const member: Answers = { ...template };
    if (channel.kind !== "text") {
        Object.assign(member, set(VOICE, !locked), { ViewChannel: true });
    }
    if (/media/i.test(channel.name)) member.AttachFiles = true;
    if (/command/i.test(channel.name)) Object.assign(member, { SendMessages: true, UseApplicationCommands: true });
    const readOnly = channel.kind === "text" && (/welcome|rules|announce/i.test(channel.name) || channel.tickets
        || (channel.everyoneDenies("SendMessages") && !channel.memberAllows("SendMessages")));
    if (readOnly) {
        Object.assign(member, set(["SendMessages", "CreatePublicThreads", "CreatePrivateThreads", "AttachFiles", "SendVoiceMessages", "SendPolls"], false), {
            ViewChannel: true, ReadMessageHistory: true,
            // a ticket opened here is a thread its owner has to be able to write in
            SendMessagesInThreads: Boolean(channel.tickets),
        });
    }
    // newcomers also see the greeting, the rules and the server's counters, without taking part
    const welcoming = channel.kind === "text" && /welcome|rules/i.test(channel.name);
    const everyone = welcoming || locked ? { ...nothing, ViewChannel: true, ...(welcoming && { ReadMessageHistory: true }) } : nothing;
    return { everyone, member };
}

// applies the plan to every channel, using one channel's settings for the member role as the pattern
async function applyMemberAccess(guild: Guild, memberRoleId: string, templateId: string, ticketChannelId: string) {
    const role = guild.roles.cache.get(memberRoleId);
    if (!role) throw new BotError("Choose the verification role in the dashboard first.");
    const source = guild.channels.cache.get(templateId);
    const pattern = source && "permissionOverwrites" in source ? source.permissionOverwrites.cache.get(role.id) : undefined;
    if (!pattern?.allow.has(Flag.ViewChannel)) throw new BotError("Pick a channel where the member role is allowed to view, such as general.");
    const template = Object.fromEntries(TEXT.map((item) => [item, pattern.allow.has(Flag[item]) ? true : pattern.deny.has(Flag[item]) ? false : null])) as Answers;

    // every channel is read before any is changed, so one edit cannot change how the next is judged
    const work = [...guild.channels.cache.values()].flatMap((channel) => {
        if (channel.isThread() || !("permissionOverwrites" in channel) || channel.id === templateId) return [];
        const everyone = channel.permissionOverwrites.cache.get(guild.id);
        const member = channel.permissionOverwrites.cache.get(role.id);
        const plan = planFor({
            name: channel.name,
            kind: channel.type === ChannelType.GuildCategory ? "category" : channel.isVoiceBased() ? "voice" : "text",
            everyoneDenies: (item) => Boolean(everyone?.deny.has(Flag[item])),
            memberAllows: (item) => Boolean(member?.allow.has(Flag[item])),
            tickets: channel.id === ticketChannelId,
        }, template);
        return plan ? [{ channel, plan }] : [];
    });
    // the pattern channel itself only needs newcomers shut out
    if (source && "permissionOverwrites" in source) {
        await source.permissionOverwrites.edit(guild.id, set([...TEXT, ...VOICE.filter(() => source.isVoiceBased())], false), { type: OverwriteType.Role });
    }

    const failed: string[] = [];
    for (const { channel, plan } of work) {
        try {
            // members are let in before everyone else is shut out
            if (plan.member) await channel.permissionOverwrites.edit(role.id, plan.member, { type: OverwriteType.Role });
            await channel.permissionOverwrites.edit(guild.id, plan.everyone, { type: OverwriteType.Role });
        } catch {
            failed.push(channel.name);
        }
    }
    return { done: work.length - failed.length + 1, failed };
}

export { applyMemberAccess, planFor };
