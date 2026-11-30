// Importing modules
import { ChannelType, PermissionFlagsBits, VoiceBasedChannel } from "discord.js";
import Case from "../../shared/models/case.model.js";
import { logsFor } from "../../shared/dao/database.store.js";
import BotError from "../core/errors.js";
import logEvent from "../core/log.service.js";
import toAccessMember from "../core/member.js";
import { outranks } from "../core/access.js";
import { DANGEROUS_PERMISSIONS } from "../features/security.rules.js";
import deleteMessagesOf from "../features/cleanup.js";
import { applyEmoji } from "../features/channel.emoji.js";
import configStore from "../core/config.store.js";
import type { ModAction } from "../features/moderation.service.js";
import type { Permission } from "../../shared/constants/permissions.constants.js";
import { Command, CommandContext, options } from "./command.js";

const VOICE_CHANNELS = [ChannelType.GuildVoice, ChannelType.GuildStageVoice];
const reason = options.text("reason", "Why", false, { max_length: 400 });

// a command that applies one moderation action to a member
const action = (
    name: string, modAction: ModAction, permission: Permission, description: string, extra: ReturnType<typeof options.number>[] = [],
): Command => ({
    name,
    description,
    permission,
    options: [options.user("user", "Member"), ...extra, reason],
    run: ({ interaction, services }) => services.moderation.run(interaction.guild, {
        action: modAction,
        userId: interaction.options.getUser("user", true).id,
        reason: interaction.options.getString("reason") ?? undefined,
        minutes: interaction.options.getInteger("minutes") ?? undefined,
        deleteDays: interaction.options.getInteger("delete_days") ?? undefined,
        actor: interaction.member,
    }),
});

// moving ignores role order on purpose: whoever holds voice.move may move anyone
async function move({ interaction, services }: CommandContext, members: Iterable<{ voice: { setChannel(to: VoiceBasedChannel, why: string): Promise<unknown> } }>) {
    const to = interaction.options.getChannel("to", true, VOICE_CHANNELS as ChannelType.GuildVoice[]);
    // never move people somewhere the moderator cannot go themselves
    if (!to.permissionsFor(interaction.member).has(PermissionFlagsBits.Connect)) throw new BotError("You cannot join that channel.");
    let moved = 0;
    for (const member of members) {
        await member.voice.setChannel(to, `Moved by ${interaction.user.tag}`).then(() => moved++, () => {});
    }
    await logEvent(services.botId, interaction.guild, "voice", `${interaction.user.tag} moved ${moved} member(s) to ${to.name}.`);
    return `Moved ${moved} member(s) to ${to.name}.`;
}

// the everyday channel permissions that may be set from Discord
const CHANNEL_CHOICES = [
    ["ViewChannel", "See the channel"], ["SendMessages", "Send messages"], ["SendVoiceMessages", "Send voice messages"],
    ["AttachFiles", "Attach files"], ["EmbedLinks", "Link previews"], ["AddReactions", "Add reactions"], ["UseExternalEmojis", "Use other emojis"],
    ["UseExternalStickers", "Use other stickers"], ["SendPolls", "Send polls"], ["CreatePublicThreads", "Create threads"],
    ["SendMessagesInThreads", "Write in threads"], ["ReadMessageHistory", "Read history"], ["UseApplicationCommands", "Use commands"],
    ["Connect", "Join voice"], ["Speak", "Speak"], ["Stream", "Video and screen share"], ["UseSoundboard", "Use the soundboard"],
    ["UseExternalSounds", "Use other sounds"], ["UseVAD", "Talk without push to talk"],
] as const;

// renames the chosen channel, which the caller must be able to see
async function channelEmoji({ interaction, services, config }: CommandContext, emoji: string) {
    const picked = interaction.options.getChannel("channel")?.id ?? interaction.channelId;
    const channel = interaction.guild.channels.cache.get(picked);
    if (!channel || !channel.permissionsFor(interaction.member)?.has(PermissionFlagsBits.ViewChannel)) throw new BotError("You cannot change that channel.");
    const done = await applyEmoji(channel, emoji, interaction.user.tag,
        (item) => Boolean(item.permissionsFor(interaction.member)?.has(PermissionFlagsBits.ViewChannel)),
        // clock channels name themselves
        config.clock.channels.map((item) => item.id));
    await logEvent(services.botId, interaction.guild, "moderation", `${interaction.user.tag} changed the name of <#${channel.id}>.`);
    return done;
}

// changes what @everyone may do in the current channel; null returns a setting to its default
async function setEveryone({ interaction, services }: CommandContext, changes: Record<string, false | null>, done: string) {
    const channel = interaction.channel;
    if (!channel || !("permissionOverwrites" in channel)) throw new BotError("That cannot be changed in this channel.");
    await channel.permissionOverwrites.edit(interaction.guild.roles.everyone, changes);
    await logEvent(services.botId, interaction.guild, "moderation", `${interaction.user.tag} in #${channel.name}: ${done}`);
    return done;
}

// bulk deletes recent messages, either all of them here or one person's
async function purge({ interaction, services }: CommandContext) {
    const channel = interaction.channel;
    if (!channel) throw new BotError("Use this in a channel.");
    const amount = interaction.options.getInteger("amount", true);
    const user = interaction.options.getUser("user");
    const everywhere = interaction.options.getBoolean("everywhere") ?? false;
    if (everywhere && !user) throw new BotError("Pick a member to clean up across all channels.");

    let count: number;
    if (user) {
        const target = interaction.options.getMember("user");
        if (target && target.id !== interaction.user.id && !outranks(toAccessMember(interaction.member), toAccessMember(target))) {
            throw new BotError("You can only do this to members below your highest role.");
        }
        count = await deleteMessagesOf(interaction.guild, interaction.member, user.id, amount, everywhere ? undefined : channel);
    } else {
        count = (await channel.bulkDelete(amount, true)).size;
    }

    const scope = `${user ? ` from ${user.tag}` : ""} ${everywhere ? "across channels" : `in #${channel.name}`}`;
    await logEvent(services.botId, interaction.guild, "moderation", `${interaction.user.tag} purged ${count} messages${scope}.`);
    return `Deleted ${count} message(s). Messages older than 14 days cannot be bulk deleted.`;
}

// turns the manual lockdown on or off, or reports it
async function raidMode({ interaction, services, config }: CommandContext) {
    const state = interaction.options.getString("state", true);
    if (state === "status") return `Raid mode is ${config.security.raidMode ? "ON" : "off"}.`;
    const raidMode = state === "on";
    await configStore.update(services.botId, interaction.guildId, { security: { ...config.security, raidMode } });
    await logEvent(services.botId, interaction.guild, "security", `${interaction.user.tag} turned raid mode ${state}.`);
    return raidMode ? "Raid mode is ON. Everyone who joins now is removed until you turn it off." : "Raid mode is off.";
}

// everything the bot remembers about one person
async function history({ interaction, services }: CommandContext) {
    const user = interaction.options.getUser("user", true);
    const member = interaction.options.getMember("user");
    const where = { botId: services.botId, guildId: interaction.guildId, userId: user.id };
    const [cases, warnings, quarantined] = await Promise.all([
        Case.find(where).sort({ number: -1 }).lean(),
        Case.countDocuments({ ...where, type: "warn", active: true }),
        Case.exists({ ...where, type: "quarantine", active: true }),
    ]);
    const totals = new Map<string, number>();
    for (const item of cases) totals.set(item.type, (totals.get(item.type) ?? 0) + 1);
    const time = (value: number) => `<t:${Math.floor(value / 1000)}:D>`;

    return [
        `**${user.tag}**`,
        `Account created ${time(user.createdTimestamp)}${member?.joinedTimestamp ? `, joined ${time(member.joinedTimestamp)}` : ""}`,
        `Active warnings: ${warnings}${quarantined ? " · IN QUARANTINE" : ""}`,
        `All actions: ${[...totals].map(([type, count]) => `${type} ${count}`).join(", ") || "none"}`,
        ...cases.slice(0, 8).map((item) => `#${item.number} ${item.type} by ${item.moderatorName}: ${item.reason.slice(0, 80)}`),
    ].join("\n").slice(0, 2000);
}

// gives or removes a role, never one that would raise someone to the caller's level
async function changeRole({ interaction, services }: CommandContext, add: boolean) {
    const role = interaction.options.getRole("role", true);
    const target = interaction.options.getMember("user");
    if (!target) throw new BotError("That user is not in this server.");
    const actor = interaction.member;
    const isOwner = actor.id === interaction.guild.ownerId;

    if (role.managed || role.id === interaction.guild.id) throw new BotError("That role cannot be assigned.");
    if (!isOwner && role.position >= actor.roles.highest.position) throw new BotError("You can only manage roles below your own.");
    if (!toAccessMember(actor).isAdmin && (role.permissions.bitfield & DANGEROUS_PERMISSIONS)) {
        throw new BotError("Only administrators can hand out roles with staff powers.");
    }
    if (target.id !== actor.id && !outranks(toAccessMember(actor), toAccessMember(target))) {
        throw new BotError("You can only manage members below your highest role.");
    }

    await target.roles[add ? "add" : "remove"](role, `By ${interaction.user.tag}`);
    const summary = `${add ? "Gave" : "Removed"} ${role.name} ${add ? "to" : "from"} ${target.user.tag}.`;
    await logEvent(services.botId, interaction.guild, "moderation", `${interaction.user.tag}: ${summary}`);
    return summary;
}

const moderationCommands: Command[] = [
    {
        name: "reactions",
        description: "Remove reactions from a message in this channel",
        permission: "messages.reactions",
        options: [options.text("message", "Message link or ID", true, { max_length: 200 }), options.text("emoji", "Only this emoji", false, { max_length: 64 })],
        run: async ({ interaction, services }) => {
            const channel = interaction.channel;
            if (!channel || !channel.permissionsFor(interaction.member)?.has(PermissionFlagsBits.ViewChannel)) throw new BotError("That cannot be done here.");
            const id = /(\d{17,20})\/?$/.exec(interaction.options.getString("message", true).trim())?.[1];
            const message = id ? await channel.messages.fetch(id).catch(() => null) : null;
            if (!message) throw new BotError("I cannot find that message in this channel.");
            const wanted = interaction.options.getString("emoji")?.trim();
            if (wanted) {
                const custom = /:(\d{17,20})>?$/.exec(wanted)?.[1];
                const reaction = message.reactions.cache.find((item) => item.emoji.id === custom || item.emoji.name === wanted);
                if (!reaction) throw new BotError("That reaction is not on the message.");
                await reaction.remove();
            } else await message.reactions.removeAll();
            await logEvent(services.botId, interaction.guild, "moderation", `${interaction.user.tag} removed reactions in <#${channel.id}>.`);
            return wanted ? "That reaction was removed." : "All reactions were removed.";
        },
    },
    {
        name: "channelperm",
        description: "Allow or deny one everyday permission for a role in this channel",
        permission: "mod.channels",
        options: [
            options.role("role", "Which role"),
            options.text("permission", "What", true, { choices: CHANNEL_CHOICES.map(([value, name]) => ({ name, value })) }),
            options.text("state", "Allow, deny or leave to the server", true, { choices: [{ name: "Allow", value: "allow" }, { name: "Deny", value: "deny" }, { name: "Default", value: "default" }] }),
        ],
        run: async ({ interaction, services }) => {
            const channel = interaction.channel;
            if (!channel || !("permissionOverwrites" in channel)) throw new BotError("That cannot be changed in this channel.");
            const role = interaction.options.getRole("role", true);
            const permission = interaction.options.getString("permission", true);
            const choice = CHANNEL_CHOICES.find(([value]) => value === permission);
            if (!choice) throw new BotError("Pick a permission from the list.");
            // nobody changes the channel access of a role at or above their own
            if (interaction.user.id !== interaction.guild.ownerId && role.id !== interaction.guildId && role.position >= interaction.member.roles.highest.position) {
                throw new BotError("You can only change roles below your own.");
            }
            // the caller needs the permission here themselves, so they cannot hand out more than they have
            if (!channel.permissionsFor(interaction.member).has(PermissionFlagsBits[choice[0]])) throw new BotError("You do not have that permission in this channel yourself.");
            const state = interaction.options.getString("state", true);
            await channel.permissionOverwrites.edit(role.id, { [choice[0]]: state === "default" ? null : state === "allow" });
            await logEvent(services.botId, interaction.guild, "moderation", `${interaction.user.tag} set ${choice[1]} to ${state} for @${role.name} in <#${channel.id}>.`);
            return `**${choice[1]}** is now **${state}** for <@&${role.id}> here.`;
        },
    },
    {
        name: "logs",
        description: "The latest entries of the bot's log",
        permission: "logs.view",
        run: async ({ interaction, services }) => {
            const entries = await (await logsFor(services.botId)).find({ botId: services.botId, guildId: interaction.guildId }).sort({ createdAt: -1 }).limit(10).lean();
            if (!entries.length) return "Nothing has been logged yet.";
            return entries.map((entry) => `<t:${Math.floor(entry.createdAt.getTime() / 1000)}:R> **${entry.category}** ${entry.message.replace(/\s+/g, " ").slice(0, 150)}`).join("\n");
        },
    },
    {
        name: "channelemoji",
        description: "The emoji in front of a channel name",
        subcommands: [
            {
                name: "set",
                description: "Add or change the emoji of a channel or a whole category",
                permission: "mod.channels",
                options: [options.text("emoji", "One standard emoji", true, { max_length: 16 }), options.channel("channel", "A channel, or a category for all inside (this channel if empty)", false)],
                run: (context) => channelEmoji(context, context.interaction.options.getString("emoji", true)),
            },
            {
                name: "remove",
                description: "Take the emoji off a channel or a whole category",
                permission: "mod.channels",
                options: [options.channel("channel", "A channel, or a category for all inside (this channel if empty)", false)],
                run: (context) => channelEmoji(context, ""),
            },
        ],
    },
    {
        name: "alts",
        description: "Accounts linked to, or looking like, a member",
        permission: "mod.warn",
        options: [options.user("user", "Member")],
        run: async ({ interaction, services }) => {
            const user = interaction.options.getUser("user", true);
            const { linked, suspects } = await services.alts.report(interaction.guild, user);
            if (!linked.length && !suspects.length) return `Nothing links <@${user.id}> to another account.`;
            return [
                `**<@${user.id}>**`, ...(linked.length ? ["", "**Marked as the same person**", ...linked] : []),
                ...(suspects.length ? ["", "**Worth checking**", ...suspects] : []),
            ].join("\n");
        },
    },
    action("warn", "warn", "mod.warn", "Warn a member"),
    {
        name: "warnings",
        description: "See a member's warnings",
        permission: "mod.warn",
        options: [options.user("user", "Member")],
        run: async ({ interaction, services }) => {
            const user = interaction.options.getUser("user", true);
            const list = await Case.find({ botId: services.botId, guildId: interaction.guildId, userId: user.id, type: "warn", active: true })
                .sort({ number: -1 }).limit(15).lean();
            if (!list.length) return `${user.tag} has no warnings.`;
            return `Warnings for ${user.tag}:\n${list.map((item) => `#${item.number} by ${item.moderatorName}: ${item.reason.slice(0, 80)}`).join("\n")}`;
        },
    },
    {
        name: "unwarn",
        description: "Remove one warning by its case number",
        permission: "mod.warn",
        options: [options.number("case", "Case number", true, { min_value: 1 })],
        run: async ({ interaction, services }) => {
            const number = interaction.options.getInteger("case", true);
            const own = await Case.exists({ botId: services.botId, guildId: interaction.guildId, number, userId: interaction.user.id });
            if (own && interaction.user.id !== interaction.guild.ownerId) throw new BotError("You cannot remove your own warning.");
            await services.moderation.clearWarnings(interaction.guild, { number }, interaction.user.tag);
            return "Warning removed.";
        },
    },
    {
        name: "clearwarnings",
        description: "Remove all warnings of a member",
        permission: "mod.warn",
        options: [options.user("user", "Member")],
        run: async ({ interaction, services }) => {
            const target = interaction.options.getMember("user");
            if (target && !outranks(toAccessMember(interaction.member), toAccessMember(target))) {
                throw new BotError("You can only do this to members below your highest role.");
            }
            const count = await services.moderation.clearWarnings(interaction.guild, { userId: interaction.options.getUser("user", true).id }, interaction.user.tag);
            return `Removed ${count} warning(s).`;
        },
    },
    action("ban", "ban", "mod.ban", "Ban a user", [options.number("delete_days", "Delete their messages from the last N days", false, { min_value: 0, max_value: 7 })]),
    {
        name: "unban",
        description: "Unban a user",
        permission: "mod.ban",
        options: [options.text("user", "Start typing a banned person's name", true, { autocomplete: true }), reason],
        // a banned person cannot be picked as a member, so the ban list is searched by name
        autocomplete: async ({ interaction }) => {
            const typed = String(interaction.options.getFocused()).toLowerCase();
            const bans = await interaction.guild.bans.fetch({ limit: 1000 });
            return [...bans.values()]
                .filter(({ user }) => `${user.username} ${user.globalName ?? ""} ${user.id}`.toLowerCase().includes(typed))
                .map(({ user }) => ({ name: `${user.globalName ?? user.username} (@${user.username})`.slice(0, 100), value: user.id }));
        },
        run: ({ interaction, services }) => {
            const userId = interaction.options.getString("user", true).trim();
            if (!/^\d{17,20}$/.test(userId)) throw new BotError("Pick a name from the list that appears as you type.");
            return services.moderation.run(interaction.guild, { action: "unban", userId, reason: interaction.options.getString("reason") ?? undefined, actor: interaction.member });
        },
    },
    action("kick", "kick", "mod.kick", "Kick a member"),
    {
        name: "nickname",
        description: "Change or reset a member's nickname",
        permission: "mod.nickname",
        options: [options.user("user", "Member"), options.text("name", "New nickname, leave empty to reset", false, { max_length: 32 })],
        run: async ({ interaction, services }) => {
            const target = interaction.options.getMember("user");
            if (!target) throw new BotError("That person is not in this server.");
            if (target.id !== interaction.user.id && !outranks(toAccessMember(interaction.member), toAccessMember(target))) {
                throw new BotError("You can only do this to members below your highest role.");
            }
            if (!target.manageable) throw new BotError("I cannot rename that member. Their role is not below mine.");
            const name = interaction.options.getString("name")?.trim() || null;
            await target.setNickname(name, `Changed by ${interaction.user.tag}`);
            await logEvent(services.botId, interaction.guild, "moderation", `${interaction.user.tag} ${name ? `renamed ${target.user.tag} to ${name}` : `reset the nickname of ${target.user.tag}`}.`);
            return name ? `<@${target.id}> is now **${name}**.` : `Reset the nickname of <@${target.id}>.`;
        },
    },
    action("timeout", "timeout", "mod.timeout", "Time a member out", [options.number("minutes", "How long", true, { min_value: 1, max_value: 40320 })]),
    action("untimeout", "untimeout", "mod.timeout", "Remove a timeout"),
    action("servermute", "mute", "voice.mute", "Server mute a member"),
    action("serverunmute", "unmute", "voice.mute", "Remove a server mute"),
    action("serverdeafen", "deafen", "voice.deafen", "Server deafen a member"),
    action("serverundeafen", "undeafen", "voice.deafen", "Remove a server deafen"),
    action("disconnect", "disconnect", "voice.disconnect", "Disconnect a member from voice"),
    {
        name: "move",
        description: "Move a member to another voice channel",
        permission: "voice.move",
        options: [options.user("user", "Member"), options.channel("to", "Destination", true, { channel_types: VOICE_CHANNELS })],
        run: (context) => {
            const member = context.interaction.options.getMember("user");
            if (!member?.voice.channelId) throw new BotError("That member is not in a voice channel.");
            return move(context, [member]);
        },
    },
    {
        name: "moveall",
        description: "Move everyone from one voice channel to another",
        permission: "voice.move",
        options: [
            options.channel("from", "Source", true, { channel_types: VOICE_CHANNELS }),
            options.channel("to", "Destination", true, { channel_types: VOICE_CHANNELS }),
        ],
        run: (context) => {
            const from = context.interaction.options.getChannel("from", true, VOICE_CHANNELS as ChannelType.GuildVoice[]);
            return move(context, from.members.values());
        },
    },
    {
        name: "purge",
        description: "Delete recent messages, optionally from one member",
        permission: "mod.purge",
        options: [
            options.number("amount", "How many", true, { min_value: 1, max_value: 100 }),
            options.user("user", "Only this member's messages", false),
            options.toggle("everywhere", "Clean every channel, needs a member", false),
        ],
        run: purge,
    },
    {
        name: "slowmode",
        description: "Set slowmode in this channel",
        permission: "mod.channels",
        options: [options.number("seconds", "0 turns it off", true, { min_value: 0, max_value: 21600 })],
        run: async ({ interaction }) => {
            const channel = interaction.channel;
            if (!channel || !("setRateLimitPerUser" in channel)) throw new BotError("Slowmode is not available here.");
            const seconds = interaction.options.getInteger("seconds", true);
            await channel.setRateLimitPerUser(seconds, `By ${interaction.user.tag}`);
            return seconds ? `Slowmode set to ${seconds}s.` : "Slowmode off.";
        },
    },
    { name: "lock", description: "Stop everyone sending messages here", permission: "mod.channels", run: (context) => setEveryone(context, { SendMessages: false }, "Channel locked.") },
    { name: "unlock", description: "Let everyone send messages here again", permission: "mod.channels", run: (context) => setEveryone(context, { SendMessages: null }, "Channel unlocked.") },
    { name: "hide", description: "Hide this channel from everyone", permission: "mod.channels", run: (context) => setEveryone(context, { ViewChannel: false }, "Channel hidden.") },
    { name: "unhide", description: "Show this channel again", permission: "mod.channels", run: (context) => setEveryone(context, { ViewChannel: null }, "Channel visible.") },
    {
        name: "media",
        description: "Allow or block images and links previews here",
        permission: "mod.channels",
        options: [options.toggle("allowed", "Allow media")],
        run: (context) => {
            const allowed = context.interaction.options.getBoolean("allowed", true);
            const value = allowed ? null : false;
            return setEveryone(context, { AttachFiles: value, EmbedLinks: value }, allowed ? "Media allowed." : "Media blocked.");
        },
    },
    action("softban", "softban", "mod.ban", "Kick a user and delete their recent messages", [options.number("delete_days", "Days of messages to delete, default 1", false, { min_value: 1, max_value: 7 })]),
    action("quarantine", "quarantine", "mod.quarantine", "Remove a member's roles and hide the server from them"),
    action("unquarantine", "unquarantine", "mod.quarantine", "Release a member and give their roles back"),
    {
        name: "raidmode",
        description: "Remove everyone who joins while this is on",
        permission: "security.raidmode",
        options: [options.text("state", "On, off or check", true, { choices: ["on", "off", "status"].map((value) => ({ name: value, value })) })],
        run: raidMode,
    },
    {
        name: "history",
        description: "See a member's moderation history",
        permission: "mod.warn",
        options: [options.user("user", "Member")],
        run: history,
    },
    {
        name: "role",
        description: "Give or remove roles",
        subcommands: [true, false].map((add) => ({
            name: add ? "give" : "remove",
            description: add ? "Give a role to a member" : "Remove a role from a member",
            permission: "roles.manage" as const,
            options: [options.user("user", "Member"), options.role("role", "Role")],
            run: (context: CommandContext) => changeRole(context, add),
        })),
    },
];

export default moderationCommands;
