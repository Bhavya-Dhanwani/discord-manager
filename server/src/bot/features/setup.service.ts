// Importing modules
import {
    ChannelType, EmbedBuilder, Guild, GuildDefaultMessageNotifications, GuildSystemChannelFlags, OverwriteResolvable, OverwriteType, PermissionFlagsBits,
} from "discord.js";
import configStore from "../core/config.store.js";
import logEvent from "../core/log.service.js";
import { clockName } from "./clock.service.js";
import syncDepartmentRoles from "./department.roles.js";
import defaultChannels from "./setup.cleanup.js";
import { WICK_ID } from "../../shared/constants/partners.constants.js";
import type CommunityService from "./community.service.js";
import type GateService from "./gate.service.js";
import { CATEGORY_ARROW, hasEmoji, plainName, setChannelEmoji } from "./channel.emoji.js";
import { applyProfile, CATEGORY_PROFILES, CHANNEL_PROFILES, MEMBER_PERMISSIONS } from "./setup.permissions.js";
import moderatorRoles, { MODERATOR_RANKS } from "./setup.moderators.js";
import { prepareWorklog } from "./worklog.js";
import type QuarantineService from "./quarantine.service.js";
import type TicketService from "./ticket.service.js";
import type RulesService from "./rules.service.js";
import picture from "../../shared/utils/picture.util.js";

const { ViewChannel, SendMessages, ReadMessageHistory, Connect } = PermissionFlagsBits;

export const SETUP_PACKS = ["cleanup", "basics", "voice", "support", "safety", "moderators", "worklogs", "lounge", "startup", "clock", "rules", "arrange", "channelEmojis", "verification"] as const;
export type SetupPack = typeof SETUP_PACKS[number];


const CLOCKS = ["📅 {date}", "👥 Members: {members}"];

// one emoji per category, shared by the channels in it, in the style of Not Your College
const GROUP_EMOJIS: Record<string, string> = {
    "Information": "🦢", "Community": "🪐", "Voice": "💫", "Support": "🎟️", "Staff": "💲", "Logs": "📁",
};
// channels with an emoji of their own
const OWN_EMOJIS: Record<string, string> = { "commands": "⚙️", "Staff VC": "👻", "ticket-alerts": "🚨" };

// the staff rooms, in the order they appear
const ROOMS: [name: string, type: "text" | "forum" | "voice"][] = [
    ["staff-announcement", "text"], ["staff-lounge", "text"],
    ["commands", "text"], ["suggestions-for-sv", "forum"], ["Staff VC", "voice"],
];

// names match whether or not an emoji stands in front of them
const same = (a: string, b: string) => plainName(a).toLowerCase() === plainName(b).toLowerCase();

// the tidy layout, top to bottom, with the channels that belong in each category
const LAYOUT: [category: string, channels: string[]][] = [
    ["╰┈➤ Server info", []],
    ["╰┈➤ Information", ["welcome", "rules", "verify", "announcements"]],
    ["╰┈➤ Community", ["general", "media", "bot-commands"]],
    ["╰┈➤ Voice", ["Lounge", "Study Room"]],
    ["╰┈➤ Support", ["get-support", "ticket-alerts"]],
    ["╰┈➤ Staff", ["staff-announcement", "works-and-review", "staff-lounge", "commands", "suggestions-for-sv", "Staff VC", "jail"]],
    ["╰┈➤ Logs", ["mod-logs", "ticket-transcripts"]],
];

/**
 * Builds the usual parts of a server in one go. Anything that already exists under the same name is
 * reused, so running it again adds only what is missing.
 */
class SetupService {
    private running = new Set<string>();

    constructor(private botId: string, private quarantine: QuarantineService, private tickets: TicketService, private rules: RulesService, private community: CommunityService, private gate: GateService) {}

    // whether the owner wants this, and the name they gave it
    private async choice(guildId: string, key: string) {
        const { setup } = await configStore.get(this.botId, guildId);
        return { wanted: !setup.skip.includes(key), name: setup.names[key] ?? key };
    }

    // one of the channels the owner can switch off or rename; nothing is made if they switched it off
    private async optional(guild: Guild, created: string[], key: string, type: ChannelType.GuildText | ChannelType.GuildVoice | ChannelType.GuildForum, category: string, permissionOverwrites?: OverwriteResolvable[]) {
        const { wanted, name } = await this.choice(guild.id, key);
        if (!wanted) return null;
        const exists = guild.channels.cache.find((item) => item.type === type && same(item.name, name));
        if (exists) return exists;
        // the category is only made once there is something to put in it
        const hidden = CATEGORY_PROFILES[plainName(category)] === "hidden" ? this.staffOnly(guild) : undefined;
        const parent = await this.channel(guild, created, category, ChannelType.GuildCategory, undefined, hidden);
        return this.channel(guild, created, name, type, parent.id, permissionOverwrites);
    }

    private staffOnly(guild: Guild): OverwriteResolvable[] {
        return [
            { id: guild.roles.everyone.id, type: OverwriteType.Role, deny: [ViewChannel] },
            { id: guild.client.user.id, type: OverwriteType.Member, allow: [ViewChannel, SendMessages, ReadMessageHistory] },
        ];
    }

    private async channel(guild: Guild, created: string[], name: string, type: ChannelType.GuildText | ChannelType.GuildVoice | ChannelType.GuildCategory | ChannelType.GuildForum, parent?: string, permissionOverwrites?: OverwriteResolvable[]) {
        const found = guild.channels.cache.find((item) => item.type === type && same(item.name, name));
        if (found) return found;
        const made = await guild.channels.create({ name, type, parent, permissionOverwrites, reason: "Server setup" });
        created.push(name);
        return made;
    }

    // everyone may read, only staff may write
    private readOnly(guild: Guild): OverwriteResolvable[] {
        return [
            { id: guild.roles.everyone.id, type: OverwriteType.Role, deny: [SendMessages] },
            { id: guild.client.user.id, type: OverwriteType.Member, allow: [ViewChannel, SendMessages, ReadMessageHistory] },
        ];
    }

    private async change<K extends "welcome" | "voice" | "general" | "clock" | "staff" | "setup">(guildId: string, section: K, changes: Record<string, unknown>) {
        const config = await configStore.get(this.botId, guildId);
        await configStore.update(this.botId, guildId, { [section]: { ...config[section], ...changes } });
    }

    // looks up a setup channel by the id the settings hold, or else by its name
    private async finder(guild: Guild) {
        const { tickets, security, setup } = await configStore.get(this.botId, guild.id);
        const configured: Record<string, string> = { "get-support": tickets.channelId, "ticket-alerts": tickets.alertChannelId, "ticket-transcripts": tickets.transcriptChannelId, jail: security.jailChannelId };
        return (name: string) => guild.channels.cache.get(configured[name] ?? "")
            ?? guild.channels.cache.find((item) => item.type !== ChannelType.GuildCategory && same(item.name, setup.names[name] ?? name)
                // a voice and a text channel may share a name
                && (item.type === ChannelType.GuildVoice) === (CHANNEL_PROFILES[name] === "voice" || name === "Staff VC"));
    }

    /**
     * A role with every Discord power and the bot's full bypass, given to the server owner. A role
     * that is merely named "Owner" is only taken over when nobody but the owner holds it.
     */
    private async ownerRole(guild: Guild, created: string[]) {
        const { general, setup } = await configStore.get(this.botId, guild.id);
        const name = setup.names.Owner ?? "Owner";
        let role = guild.roles.cache.get(general.ownerRoleId)
            ?? guild.roles.cache.find((item) => item.name.toLowerCase() === name.toLowerCase() && item.editable && !item.managed
                && item.members.every((member) => member.id === guild.ownerId));
        if (!role) {
            role = await guild.roles.create({ name, colors: { primaryColor: 0xf5b942 }, hoist: true, permissions: ["Administrator"], reason: "Server setup" });
            created.push("Owner role");
        } else if (!role.permissions.has(PermissionFlagsBits.Administrator)) {
            await role.setPermissions(["Administrator"], "Server setup");
        }
        // as high as the bot can put it
        const top = (guild.members.me?.roles.highest.position ?? 1) - 1;
        if (top > role.position) await role.setPosition(top).catch(() => {});

        const owner = await guild.members.fetch(guild.ownerId).catch(() => null);
        if (owner && !owner.roles.cache.has(role.id)) await owner.roles.add(role.id, "Server setup").catch(() => created.push("could not give you the Owner role"));

        const config = await configStore.get(this.botId, guild.id);
        const granted = config.permissions.find((grant) => grant.type === "role" && grant.targetId === role.id);
        if (!granted?.allow.includes("bypass.all")) {
            const others = config.permissions.filter((grant) => grant !== granted);
            await configStore.update(this.botId, guild.id, {
                permissions: [...others, { targetId: role.id, type: "role", allow: [...(granted?.allow ?? []), "bypass.all"] }],
            });
        }
        await this.change(guild.id, "general", { ownerRoleId: role.id });
    }

    private async cleanup(guild: Guild, created: string[]) {
        for (const channel of await defaultChannels(this.botId, guild)) {
            const done = await channel.delete("Server setup: removing Discord's starting channels").then(() => true, () => false);
            // the cache still lists it for a moment, and nothing should reuse it
            if (done) guild.channels.cache.delete(channel.id);
            created.push(done ? `removed ${channel.name}` : `could not remove ${channel.name}`);
        }
    }

    // no "someone joined, say hi" messages, and phones only ring for mentions
    private async quiet(guild: Guild, created: string[]) {
        const flags = (guild.systemChannelFlags?.bitfield ?? 0) | GuildSystemChannelFlags.SuppressJoinNotifications | GuildSystemChannelFlags.SuppressJoinNotificationReplies;
        await guild.edit({ systemChannelFlags: flags, defaultMessageNotifications: GuildDefaultMessageNotifications.OnlyMentions, reason: "Server setup" })
            .catch(() => created.push("could not turn off join messages"));
    }

    // newcomers see only welcome, rules, verify and support until they are verified
    private async verification(guild: Guild, created: string[]) {
        const { community, security, tickets, onboarding } = await configStore.get(this.botId, guild.id);
        const member = (await this.choice(guild.id, "Member")).name.toLowerCase();
        const verified = guild.roles.cache.get(community.verifyRoleId) ?? guild.roles.cache.find((role) => role.name.toLowerCase() === member);
        if (!verified) return void created.push("verification needs the Member role");

        const channel = await this.optional(guild, created, "verify", ChannelType.GuildText, "╰┈➤ Information", this.readOnly(guild));
        const { name, wanted } = await this.choice(guild.id, "Unverified");
        if (!wanted) return;
        const role = guild.roles.cache.get(security.unverifiedRoleId)
            ?? guild.roles.cache.find((item) => item.name.toLowerCase() === name.toLowerCase() && item.editable && !item.members.size)
            ?? await guild.roles.create({ name, permissions: [], reason: "Server setup" }).then((made) => { created.push(`${name} role`); return made; });

        const find = await this.finder(guild);
        const open = [find("welcome"), find("rules"), channel, guild.channels.cache.get(tickets.channelId)].flatMap((item) => (item ? [item.id] : []));
        const bots = [...new Set([...security.allowedBotIds, WICK_ID])];
        await configStore.update(this.botId, guild.id, {
            community: { ...community, verifyRoleId: verified.id },
            security: { ...security, gate: true, unverifiedRoleId: role!.id, openChannelIds: [...new Set([...security.openChannelIds, ...open])], allowedBotIds: bots },
            // handing out the verification role any other way would walk straight past the gate
            onboarding: {
                ...onboarding,
                autoRoleIds: onboarding.autoRoleIds.filter((id) => id !== verified.id),
                memberRoleId: onboarding.memberRoleId === verified.id ? "" : onboarding.memberRoleId,
            },
        });
        const failed = await this.gate.sync(guild);
        if (failed) created.push(`${failed} channel(s) could not be closed to newcomers`);

        if (await guild.members.fetch(WICK_ID).catch(() => null)) {
            created.push(`set Wick's verified role to ${verified.name}`);
            return;
        }
        // until Wick is added, this bot's own button lets people in
        const latest = (await configStore.get(this.botId, guild.id)).security;
        if (channel?.isTextBased() && !(latest.verifyMessageId && await channel.messages.fetch(latest.verifyMessageId).catch(() => null))) {
            const sent = await this.community.sendVerifyPanel(channel);
            await configStore.update(this.botId, guild.id, { security: { ...latest, verifyMessageId: sent.id } });
            created.push("verification button");
        }
        created.push("add Wick on the Other bots page to verify with it");
    }

    // gives @everyone, the Member role and each setup channel their proper permissions
    private async setPermissions(guild: Guild, created: string[]) {
        const { voice, clock } = await configStore.get(this.botId, guild.id);
        let failed = 0;
        const attempt = (work: Promise<unknown>) => work.then(() => true, () => { failed++; return false; });

        await attempt(guild.roles.everyone.setPermissions(MEMBER_PERMISSIONS, "Server setup"));
        const wanted = (await this.choice(guild.id, "Member")).name.toLowerCase();
        const member = guild.roles.cache.find((role) => role.name.toLowerCase() === wanted);
        if (member?.editable) await attempt(member.setPermissions(MEMBER_PERMISSIONS, "Server setup"));

        const find = await this.finder(guild);
        // categories first, so channels made in them later start out right
        const targets = [...guild.channels.cache.values()]
            .filter((item) => item.type === ChannelType.GuildCategory)
            .map((item) => [item, CATEGORY_PROFILES[plainName(item.name)]] as const);
        const channels = [
            ...Object.entries(CHANNEL_PROFILES).map(([name, profile]) => [find(name), profile] as const),
            [guild.channels.cache.get(voice.hubChannelId), "voice"] as const,
            ...clock.channels.map((item) => [guild.channels.cache.get(item.id), "display"] as const),
        ];
        for (const [channel, profile] of [...targets, ...channels]) {
            if (channel && profile) await attempt(applyProfile(channel, profile));
        }
        if (failed) created.push(`${failed} permission change(s) failed`);
    }

    // puts the known channels into their categories and the categories into order; nothing is deleted
    private async arrange(guild: Guild, created: string[]) {
        const { voice, tickets } = await configStore.get(this.botId, guild.id);
        const find = await this.finder(guild);

        const order: string[] = [];
        for (const [title, names] of LAYOUT) {
            const channels = names.map(find).filter((item) => item !== undefined);
            if (title === "╰┈➤ Voice" && guild.channels.cache.has(voice.hubChannelId)) channels.push(guild.channels.cache.get(voice.hubChannelId)!);
            const exists = guild.channels.cache.some((item) => item.type === ChannelType.GuildCategory && same(item.name, title));
            if (!exists && !channels.length) continue;
            const hidden = CATEGORY_PROFILES[plainName(title)] === "hidden" ? this.staffOnly(guild) : undefined;
            const category = await this.channel(guild, created, title, ChannelType.GuildCategory, undefined, hidden);
            order.push(category.id);
            // a category made before the arrow style takes the new name
            if (!category.name.startsWith(CATEGORY_ARROW)) await category.setName(title, "Server setup").catch(() => {});
            for (const channel of channels) {
                if (channel.isThread() || !("setParent" in channel) || channel.parentId === category.id) continue;
                // each channel keeps its own permissions when it moves
                await channel.setParent(category.id, { lockPermissions: false, reason: "Server setup" }).catch(() => {});
            }
            if (title === "╰┈➤ Support" && !tickets.categoryId) {
                const latest = (await configStore.get(this.botId, guild.id)).tickets;
                await configStore.update(this.botId, guild.id, { tickets: { ...latest, categoryId: category.id } });
            }
        }
        if (!order.length) return;
        // the staff rooms also keep their order, announcements on top
        const rooms = LAYOUT.find(([title]) => title === "╰┈➤ Staff")![1].map(find).filter((item) => item !== undefined);
        if (rooms.length) await guild.channels.setPositions(rooms.map((channel, position) => ({ channel: channel.id, position }))).catch(() => {});
        // every other category follows in its old order, or Discord would mix them in between
        const rest = [...guild.channels.cache.values()]
            .filter((item) => item.type === ChannelType.GuildCategory && !order.includes(item.id))
            .sort((a, b) => ("rawPosition" in a ? a.rawPosition : 0) - ("rawPosition" in b ? b.rawPosition : 0))
            .map((item) => item.id);
        await guild.channels.setPositions([...order, ...rest].map((channel, position) => ({ channel, position })));
    }

    // puts an emoji in front of the channels in the known categories that have none yet
    private async addChannelEmojis(guild: Guild, created: string[]) {
        const clocks = (await configStore.get(this.botId, guild.id)).clock.channels.map((item) => item.id);
        for (const category of guild.channels.cache.values()) {
            if (category.type !== ChannelType.GuildCategory) continue;
            const emoji = GROUP_EMOJIS[plainName(category.name)];
            if (!emoji) continue;
            for (const channel of guild.channels.cache.values()) {
                // clock channels name themselves
                if (channel.isThread() || channel.parentId !== category.id || clocks.includes(channel.id)) continue;
                // setup's own earlier emoji is brought up to date after a channel moves; other chosen emojis are kept
                const earlier = emoji === GROUP_EMOJIS.Staff ? GROUP_EMOJIS.Logs : emoji === GROUP_EMOJIS.Logs ? GROUP_EMOJIS.Support : null;
                const outdated = earlier !== null && channel.name.startsWith(`${earlier}｜`);
                if (hasEmoji(channel.name) && !outdated) continue;
                const own = OWN_EMOJIS[plainName(channel.name)] ?? emoji;
                const done = await setChannelEmoji(channel, own, "server setup").then(() => true, () => false);
                if (done) created.push(`${own} ${plainName(channel.name)}`);
            }
        }
    }

    // the three moderator ranks, their bot permissions, and a Moderation department built from them
    private async moderators(guild: Guild, created: string[]) {
        const { setup, staff } = await configStore.get(this.botId, guild.id);
        const ranks = MODERATOR_RANKS.filter((rank) => !setup.skip.includes(rank.key));
        if (!ranks.length) return;
        const known = staff.departments.flatMap((item) => item.roleIds);
        const made = await moderatorRoles(guild, ranks, (key) => setup.names[key] ?? key, known, created);

        // permissions are only given to a role the first time, so later changes in the dashboard stay
        const { permissions } = await configStore.get(this.botId, guild.id);
        const added = made.filter((item) => !permissions.some((grant) => grant.targetId === item.id));
        if (added.length) {
            await configStore.update(this.botId, guild.id, {
                permissions: [...permissions, ...added.map((item) => ({ targetId: item.id, type: "role", allow: item.rank.bot }))],
            });
        }
        if (!staff.departments.some((item) => item.name === "Moderation" || item.roleIds.some((id) => made.some((role) => role.id === id)))) {
            await this.change(guild.id, "staff", { departments: [...staff.departments, { name: "Moderation", roleIds: made.map((item) => item.id), pointsPerRank: 100 }] });
            created.push("Moderation department");
        }
    }

    // one role every moderator holds, whatever their rank, to give them all the same things
    private async departmentRole(guild: Guild, created: string[]) {
        const { staff } = await configStore.get(this.botId, guild.id);
        const department = staff.departments.find((item) => item.name === "Moderation");
        const { name, wanted } = await this.choice(guild.id, "Moderation");
        if (!department || !wanted) return;
        let role = guild.roles.cache.get(department.baseRoleId)
            ?? guild.roles.cache.find((item) => item.name.toLowerCase() === name.toLowerCase() && item.editable && !item.managed && !item.members.size);
        if (!role) {
            role = await guild.roles.create({ name, colors: { primaryColor: 0x99aab5 }, permissions: [], reason: "Server setup" });
            created.push(`${name} role`);
        }
        if (department.baseRoleId !== role.id) {
            await this.change(guild.id, "staff", { departments: staff.departments.map((item) => (item === department ? { ...item, baseRoleId: role.id } : item)) });
        }
        for (const member of (await guild.members.fetch()).values()) await syncDepartmentRoles(this.botId, member);
    }

    // the private forum, with its guide and one post for each rank
    private async worklogs(guild: Guild, created: string[]) {
        let forum = guild.channels.cache.get((await configStore.get(this.botId, guild.id)).staff.workForumId);
        if (!forum) {
            // a server that cannot have forums gets an ordinary channel instead
            const make = (type: ChannelType.GuildForum | ChannelType.GuildText) => this.optional(guild, created, "works-and-review", type, "╰┈➤ Staff", this.staffOnly(guild));
            forum = await make(ChannelType.GuildForum).catch(() => make(ChannelType.GuildText)) ?? undefined;
            if (!forum) return;
            await this.change(guild.id, "staff", { workForumId: forum.id });
        }
        if (forum.type !== ChannelType.GuildForum) return;
        const { departments } = (await configStore.get(this.botId, guild.id)).staff;
        const ranks = departments.flatMap((item) => item.roleIds).map((id) => guild.roles.cache.get(id)?.name).filter((name) => name !== undefined);
        await prepareWorklog(forum, ranks).catch(() => created.push("could not make the worklog posts"));
    }

    // the private rooms of the staff team; who may enter follows the staff ranks
    private async lounge(guild: Guild, created: string[]) {
        const types = { text: ChannelType.GuildText, forum: ChannelType.GuildForum, voice: ChannelType.GuildVoice } as const;
        const made: string[] = [];
        for (const [key, type] of ROOMS) {
            const room = (kind: ChannelType.GuildText | ChannelType.GuildForum | ChannelType.GuildVoice) => this.optional(guild, created, key, kind, "╰┈➤ Staff", this.staffOnly(guild));
            // a server that cannot have forums gets an ordinary channel instead
            const channel = type === "forum" ? await room(types.forum).catch(() => room(ChannelType.GuildText)) : await room(types[type]);
            if (!channel) continue;
            made.push(channel.id);
            if (key !== "staff-announcement" || !("permissionOverwrites" in channel)) continue;
            const { permissions } = await configStore.get(this.botId, guild.id);
            const writers = permissions.filter((grant) => grant.type === "role" && grant.allow.some((item) => item === "staff.manage" || item === "bypass.all") && guild.roles.cache.has(grant.targetId));
            for (const grant of writers) {
                await channel.permissionOverwrites.edit(grant.targetId, { SendMessages: true }, { type: OverwriteType.Role }).catch(() => {});
            }
        }
        const { staff } = await configStore.get(this.botId, guild.id);
        const kept = staff.roomIds.filter((id) => guild.channels.cache.has(id));
        await this.change(guild.id, "staff", { roomIds: [...new Set([...kept, ...made])] });
    }

    // a getting started message, posted a single time
    private async startupMessage(guild: Guild, created: string[]) {
        const { setup } = await configStore.get(this.botId, guild.id);
        const find = await this.finder(guild);
        const channel = find("announcements") ?? find("general");
        if (!setup.startup || !channel?.isTextBased()) return;
        if (setup.startupMessageId && await channel.messages.fetch(setup.startupMessageId).catch(() => null)) return;
        const link = (name: string) => { const found = find(name); return found ? `<#${found.id}>` : `#${name}`; };
        const text = setup.startup.replaceAll("{server}", guild.name).replaceAll("{rules}", link("rules"))
            .replaceAll("{general}", link("general")).replaceAll("{support}", link("get-support"));
        const card = new EmbedBuilder().setColor(0x5865f2).setDescription(text.slice(0, 4096));
        const image = await picture(this.botId, guild.id, setup.startupImage, "startup");
        if (image) card.setImage(image.url);
        const message = await channel.send({ embeds: [card], files: image?.files ?? [], allowedMentions: { parse: [] } });
        await this.change(guild.id, "setup", { startupMessageId: message.id });
        created.push("startup message");
    }

    async run(guild: Guild, packs: SetupPack[], timezone: string) {
        if (this.running.has(guild.id)) return [];
        this.running.add(guild.id);
        const created: string[] = [];
        const { Category, Text, Voice } = { Category: ChannelType.GuildCategory, Text: ChannelType.GuildText, Voice: ChannelType.GuildVoice } as const;
        try {
            const config = () => configStore.get(this.botId, guild.id);

            // Discord's starting channels go first, so setup builds fresh ones rather than reusing them
            if (packs.includes("cleanup")) await this.cleanup(guild, created);
            // moderator ranks come first, so the Owner role ends up above them
            if (packs.includes("moderators")) {
                await this.moderators(guild, created);
                await this.departmentRole(guild, created);
            }
            if ((await this.choice(guild.id, "Owner")).wanted) await this.ownerRole(guild, created);
            const member = await this.choice(guild.id, "Member");
            if (member.wanted && !guild.roles.cache.find((role) => role.name.toLowerCase() === member.name.toLowerCase())) {
                await guild.roles.create({ name: member.name, permissions: [...MEMBER_PERMISSIONS], reason: "Server setup" });
                created.push(`${member.name} role`);
            }
            if (packs.includes("basics")) {
                const welcome = await this.optional(guild, created, "welcome", Text, "╰┈➤ Information", this.readOnly(guild));
                for (const key of ["rules", "announcements"]) await this.optional(guild, created, key, Text, "╰┈➤ Information", this.readOnly(guild));
                for (const key of ["general", "media", "bot-commands"]) await this.optional(guild, created, key, Text, "╰┈➤ Community");
                if (welcome && !(await config()).welcome.channelId) await this.change(guild.id, "welcome", { enabled: true, channelId: welcome.id });
            }
            if (packs.includes("voice")) {
                for (const key of ["Lounge", "Study Room"]) await this.optional(guild, created, key, Voice, "╰┈➤ Voice");
                const { voice } = await config();
                const hub = guild.channels.cache.get(voice.hubChannelId)
                    ?? await this.optional(guild, created, "➕ Create your room", Voice, "╰┈➤ Voice");
                if (hub) {
                    // a category deleted since it was chosen would stop every room from being made
                    const categoryId = guild.channels.cache.get(voice.categoryId)?.type === Category ? voice.categoryId : "";
                    await this.change(guild.id, "voice", { enabled: true, hubChannelId: hub.id, categoryId });
                }
            }
            if (packs.includes("support")) created.push(...await this.tickets.prepare(guild));
            if (packs.includes("safety")) {
                const logs = await this.optional(guild, created, "mod-logs", Text, "╰┈➤ Logs", this.staffOnly(guild));
                if (logs && !guild.channels.cache.has((await config()).general.logChannelId)) await this.change(guild.id, "general", { logChannelId: logs.id });
                const before = (await config()).security.jailChannelId;
                const { jail } = await this.quarantine.prepare(guild);
                if (jail.id !== before) created.push("jail");
            }
            if (packs.includes("worklogs")) await this.worklogs(guild, created);
            if (packs.includes("lounge")) await this.lounge(guild, created);
            if (packs.includes("clock")) {
                const category = await this.channel(guild, created, "╰┈➤ Server info", Category);
                const { clock } = await config();
                const kept = clock.channels.filter((item) => guild.channels.cache.has(item.id));
                for (const template of CLOCKS.filter((value) => !kept.some((item) => item.template === value))) {
                    const name = clockName(template, timezone, guild.memberCount);
                    const made = await guild.channels.create({
                        name, type: Voice, parent: category.id, reason: "Server setup",
                        // shown to everyone, joinable by no one
                        permissionOverwrites: [{ id: guild.roles.everyone.id, type: OverwriteType.Role, deny: [Connect] }],
                    });
                    kept.push({ id: made.id, template });
                    created.push(name);
                }
                await this.change(guild.id, "clock", { enabled: true, timezone, channels: kept });
            }

            if (packs.includes("rules")) {
                const { rules } = await config();
                const channel = guild.channels.cache.get(rules.channelId)
                    ?? await this.optional(guild, created, "rules", Text, "╰┈➤ Information", this.readOnly(guild));
                const first = !rules.messageIds.length;
                if (channel) {
                    await this.rules.post(guild, channel.id);
                    if (first) created.push("rule book");
                }
            }
            // made now, so it is tidied and given its emoji with the rest
            if (packs.includes("verification")) await this.optional(guild, created, "verify", ChannelType.GuildText, "╰┈➤ Information", this.readOnly(guild));
            if (packs.includes("arrange")) await this.arrange(guild, created);
            if (packs.includes("channelEmojis")) await this.addChannelEmojis(guild, created);

            // posted once every channel it points to exists
            if (packs.includes("startup")) await this.startupMessage(guild, created);

            // unless switched off, every run ends with the right permissions, once each channel sits in its place
            if ((await this.choice(guild.id, "permissions")).wanted) {
                await this.setPermissions(guild, created);
                await this.quiet(guild, created);
            }
            // closing the gate comes last, so it covers every channel made above
            if (packs.includes("verification")) await this.verification(guild, created);

            await logEvent(this.botId, guild, "dashboard", `Server setup added: ${created.join(", ") || "nothing new"}.`);
            return created;
        } finally {
            this.running.delete(guild.id);
        }
    }
}

export default SetupService;
