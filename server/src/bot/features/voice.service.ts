// Importing modules
import {
    ChannelType, Guild, GuildMember, OverwriteType, PermissionFlagsBits, Routes, VoiceBasedChannel, VoiceChannel, VoiceState,
} from "discord.js";
import TempRoom from "../../shared/models/tempRoom.model.js";
import configStore from "../core/config.store.js";
import logEvent, { who } from "../core/log.service.js";
import logger from "../../shared/config/logger.config.js";
import BotError from "../core/errors.js";
import toAccessMember from "../core/member.js";
import { hasPermission, isGranted, outranks } from "../core/access.js";
import SlidingWindow from "../core/window.js";
import requirePermission from "../core/require.js";
import GuildConfigModel from "../../shared/models/guildConfig.model.js";
import { forgetPanel, postPanel, refreshPanel } from "./voice.panel.js";

export type RoomAction =
    | "name" | "status" | "limit" | "lock" | "unlock" | "hide" | "unhide" | "chat"
    | "trust" | "untrust" | "invite" | "region" | "block" | "unblock" | "kick" | "delete" | "transfer" | "soundboard" | "info";

export interface RoomRequest {
    action: RoomAction;
    member: GuildMember;
    target?: GuildMember | null;
    text?: string;
    amount?: number;
    allowed?: boolean;
}

/**
 * Temporary voice rooms: joining the hub channel creates a room owned by the joiner,
 * which is deleted once everyone has left.
 */
class VoiceService {
    private creating = new Set<string>();
    // rooms whose people are being reconnected, which are empty for a moment on purpose
    private refreshing = new Set<string>();
    private reconnects = new SlidingWindow();

    constructor(private botId: string) {}

    async onVoiceState(before: VoiceState, after: VoiceState) {
        if (before.channelId === after.channelId) return;
        if (before.channelId) await this.deleteIfEmpty(before.guild, before.channelId);
        if (!after.channelId || !after.member || after.member.user.bot) return;

        const { voice } = await configStore.get(this.botId, after.guild.id);
        if (voice.enabled && after.channelId === voice.hubChannelId) return this.createRoom(after.member);
        await this.guardLock(after.member, after.channelId);
    }

    // the roles and members the dashboard lets into any voice channel
    private async bypassTargets(guild: Guild) {
        const { permissions } = await configStore.get(this.botId, guild.id);
        return permissions
            .filter((grant) => grant.allow.some((item) => item === "voice.bypass" || item === "bypass.all"))
            .filter((grant) => (grant.type === "role" ? guild.roles.cache.has(grant.targetId) : guild.members.cache.has(grant.targetId)))
            .map((grant) => ({ id: grant.targetId, type: grant.type === "role" ? OverwriteType.Role : OverwriteType.Member }));
    }

    /**
     * Discord only lets someone into a full channel if they may move members there, so bypass holders
     * get that on every voice channel, and lose it again when the dashboard takes the permission away.
     */
    async syncBypass(guild: Guild) {
        const targets = await this.bypassTargets(guild);
        const stored = await GuildConfigModel.findOne({ botId: this.botId, guildId: guild.id }).select("voiceBypass").lean();
        const gone = (stored?.voiceBypass ?? []).filter((id) => !targets.some((target) => target.id === id));
        if (!targets.length && !gone.length) return;

        const failed: string[] = [];
        for (const channel of guild.channels.cache.values()) {
            if (!channel.isVoiceBased()) continue;
            for (const target of targets) {
                if (channel.permissionOverwrites.cache.get(target.id)?.allow.has(PermissionFlagsBits.MoveMembers)) continue;
                await channel.permissionOverwrites.edit(target.id, { ViewChannel: true, Connect: true, MoveMembers: true }, { type: target.type })
                    .catch((error) => logger.warn({ err: error }, "Could not give the voice bypass"));
            }
            for (const id of gone) {
                if (!channel.permissionOverwrites.cache.has(id)) continue;
                await channel.permissionOverwrites.edit(id, { ViewChannel: null, Connect: null, MoveMembers: null }).catch(() => failed.push(id));
            }
        }
        // anyone whose entry could not be removed is tried again next time
        await GuildConfigModel.updateOne(
            { botId: this.botId, guildId: guild.id },
            { voiceBypass: [...new Set([...targets.map((target) => target.id), ...failed])] },
            { upsert: true },
        );
    }

    /**
     * A locked room is enforced here rather than by denying Connect, because Discord would then
     * close the room's text chat to those people as well.
     */
    private async guardLock(member: GuildMember, channelId: string) {
        if (this.refreshing.has(channelId)) return;
        const room = await TempRoom.findOne({ botId: this.botId, channelId, locked: true });
        const channel = member.guild.channels.cache.get(channelId) as VoiceChannel | undefined;
        if (!room || !channel || room.ownerId === member.id) return;
        const config = await configStore.get(this.botId, member.guild.id);
        const access = toAccessMember(member);
        if (access.isOwner || access.isAdmin || isGranted(access, config, "voice.bypass")) return;
        // trusted members, invited guests and trusted roles carry their own allow
        const everyone = member.guild.roles.everyone.id;
        const trusted = [member.id, ...access.roleIds.filter((id) => id !== everyone)]
            .some((id) => channel.permissionOverwrites.cache.get(id)?.allow.has(PermissionFlagsBits.Connect));
        if (trusted) return;
        await member.voice.disconnect("The room is locked");
        await member.send(`**${channel.name}** is locked. Ask its owner to invite you.`).catch(() => {});
    }

    private async createRoom(member: GuildMember) {
        const { guild } = member;
        const key = `${guild.id}:${member.id}`;
        if (this.creating.has(key)) return;
        this.creating.add(key);
        try {
            // sending the member back to their existing room instead of making a second one
            const existing = await TempRoom.findOne({ botId: this.botId, guildId: guild.id, ownerId: member.id });
            if (existing) {
                if (guild.channels.cache.has(existing.channelId)) {
                    await member.voice.setChannel(existing.channelId);
                    return;
                }
                await existing.deleteOne();
            }

            const { voice } = await configStore.get(this.botId, guild.id);
            const hub = guild.channels.cache.get(voice.hubChannelId);
            const parentId = [voice.categoryId, hub?.parentId].find((id) => id && guild.channels.cache.get(id)?.type === ChannelType.GuildCategory) || null;
            const parent = parentId ? guild.channels.cache.get(parentId) : null;
            const inherited = parent && "permissionOverwrites" in parent
                ? parent.permissionOverwrites.cache.map((item) => ({ id: item.id, type: item.type, allow: item.allow.bitfield, deny: item.deny.bitfield }))
                : [];
            const access = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect, PermissionFlagsBits.SendMessages];
            const own = [member.id, guild.client.user.id];

            const bypass = await this.bypassTargets(guild);

            // the soundboard starts switched off, until the owner allows it
            const sounds = PermissionFlagsBits.UseSoundboard | PermissionFlagsBits.UseExternalSounds;
            const base = inherited.find((item) => item.id === guild.roles.everyone.id);
            const everyone = { id: guild.roles.everyone.id, type: OverwriteType.Role, allow: (base?.allow ?? 0n) & ~sounds, deny: (base?.deny ?? 0n) | sounds };

            const room = await guild.channels.create({
                name: voice.nameTemplate.replaceAll("{user}", member.displayName).slice(0, 100),
                type: ChannelType.GuildVoice,
                parent: parentId,
                userLimit: voice.userLimit,
                permissionOverwrites: [
                    everyone,
                    ...inherited.filter((item) => item.id !== everyone.id && !own.includes(item.id) && !bypass.some((target) => target.id === item.id)),
                    ...own.map((id) => ({ id, type: OverwriteType.Member, allow: access })),
                    ...bypass.filter((target) => !own.includes(target.id))
                        .map((target) => ({ ...target, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect, PermissionFlagsBits.MoveMembers] })),
                ],
                reason: `Temporary room for ${member.user.tag}`,
            });
            await TempRoom.create({ botId: this.botId, guildId: guild.id, channelId: room.id, ownerId: member.id });

            // the member may have left while the room was being made
            await member.voice.setChannel(room).catch(() => this.deleteIfEmpty(guild, room.id));
            // the buttons are a convenience, so failing to post them must not undo the room
            await postPanel(this.botId, room, member.id).catch((error) => logger.warn({ err: error }, "Could not post a room panel"));
            if (!isGranted(toAccessMember(member), await configStore.get(this.botId, guild.id), "logs.hidevoice")) {
                await logEvent(this.botId, guild, "voice", {
                    title: "Voice room created", tone: "added", user: member.user,
                    fields: [["Room", `${room.name} (<#${room.id}>)`], ["Owner", who(member.user)]],
                });
            }
        } catch (error) {
            // they are left waiting in the starter channel otherwise, with no idea why
            await member.send(`I could not make your voice room in **${guild.name}**. Please tell the staff to check my permissions and the voice room settings.`).catch(() => {});
            throw error;
        } finally {
            this.creating.delete(key);
        }
    }

    private async deleteIfEmpty(guild: Guild, channelId: string) {
        if (this.refreshing.has(channelId) || !(await TempRoom.exists({ botId: this.botId, channelId }))) return;
        const channel = guild.channels.cache.get(channelId) as VoiceChannel | undefined;
        // bots playing music or recording do not keep a room alive
        if (channel && channel.members.some((member) => !member.user.bot)) return;
        await channel?.delete("Temporary room is empty").catch(() => {});
        await TempRoom.deleteOne({ botId: this.botId, channelId });
        forgetPanel(channelId);
    }

    /**
     * Discord only reads voice permissions such as the soundboard when someone connects, so after a
     * change these people are moved to a spare channel and straight back. Says whether it happened.
     */
    private async reconnect(channel: VoiceBasedChannel, members: GuildMember[]) {
        if (!members.length) return true;
        // quick repeated switching would bounce people around, and Discord limits making channels
        if (this.refreshing.has(channel.id) || this.reconnects.hit(channel.id, 20_000) > 2) return false;
        const { guild } = channel;
        this.refreshing.add(channel.id);
        let spare: VoiceChannel | undefined;
        try {
            spare = await guild.channels.create({
                name: "🔄 one moment", type: ChannelType.GuildVoice, parent: channel.parentId, reason: "Applying a voice permission",
                permissionOverwrites: [
                    { id: guild.roles.everyone.id, type: OverwriteType.Role, deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect] },
                    { id: guild.client.user.id, type: OverwriteType.Member, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect, PermissionFlagsBits.MoveMembers] },
                ],
            });
            const moved: GuildMember[] = [];
            for (const member of members) {
                await member.voice.setChannel(spare, "Applying a voice permission").then(() => moved.push(member), () => {});
            }
            let back = true;
            for (const member of moved) await member.voice.setChannel(channel.id, "Applying a voice permission").catch(() => { back = false; });
            return back && moved.length === members.length;
        } catch (error) {
            logger.warn({ err: error }, "Could not reconnect a voice room");
            return false;
        } finally {
            // the spare is only removed once nobody is left in it
            if (spare && !spare.members?.size) await spare.delete("Done").catch(() => {});
            // Discord reports the moves a little after they happen
            setTimeout(() => {
                this.refreshing.delete(channel.id);
                void this.deleteIfEmpty(guild, channel.id).catch(() => {});
            }, 5000).unref();
        }
    }

    // the soundboard for one person: by the owner of the room, or by staff given that permission
    private async personSound(member: GuildMember, target: GuildMember, allowed: boolean) {
        const { guild } = member;
        const here = member.voice.channel;
        const owned = here ? await TempRoom.exists({ botId: this.botId, channelId: here.id, ownerId: member.id }) : null;
        const config = await configStore.get(this.botId, guild.id);
        const asOwner = Boolean(owned) && hasPermission(toAccessMember(member), config, "voice.own");
        // the owner changes their own room; staff change wherever that person is
        const channel = asOwner ? here : target.voice.channel;
        if (!asOwner) {
            if (!hasPermission(toAccessMember(member), config, "voice.soundboard")) {
                throw new BotError("Only the room owner, or staff allowed to control soundboards, can do that.");
            }
            if (target.id !== member.id && !outranks(toAccessMember(member), toAccessMember(target))) {
                throw new BotError("You can only do this to members below your highest role.");
            }
        }
        if (!channel) throw new BotError("That member is not in a voice channel.");
        if (target.user.bot) throw new BotError("Pick a person.");
        const access = toAccessMember(target);
        if (access.isAdmin || access.isOwner) throw new BotError("Administrators can always use the soundboard.");

        await channel.permissionOverwrites.edit(target.id, { UseSoundboard: allowed, UseExternalSounds: allowed }, { type: OverwriteType.Member });
        const applied = target.voice.channelId !== channel.id || await this.reconnect(channel, [target]);
        await logEvent(this.botId, guild, "voice", `${member.user.tag} ${allowed ? "allowed" : "stopped"} the soundboard for ${target.user.tag} in ${channel.name}.`);
        const room = await TempRoom.findOne({ botId: this.botId, channelId: channel.id });
        if (room) void refreshPanel(this.botId, channel as VoiceChannel, room.ownerId);
        return `Soundboard ${allowed ? "allowed" : "switched off"} for <@${target.id}> in <#${channel.id}>.${applied ? "" : " It applies when they rejoin."}`;
    }

    // removes rooms that emptied while the bot was offline
    async cleanup(guild: Guild) {
        const rooms = await TempRoom.find({ botId: this.botId, guildId: guild.id });
        for (const room of rooms) await this.deleteIfEmpty(guild, room.channelId);
    }

    // handles one owner control on the room the member is currently in
    async control(request: RoomRequest): Promise<string> {
        if (request.action === "soundboard" && request.target) return this.personSound(request.member, request.target, request.allowed!);
        if (request.action !== "info") await requirePermission(this.botId, request.member, "voice.own");
        const channel = request.member.voice.channel;
        const reply = await this.apply(request);
        if (channel?.type === ChannelType.GuildVoice && ["lock", "unlock", "hide", "unhide", "chat", "soundboard", "transfer"].includes(request.action)) {
            const room = await TempRoom.findOne({ botId: this.botId, channelId: channel.id });
            // the answer to the click should not wait for the redraw
            if (room) void refreshPanel(this.botId, channel, room.ownerId);
        }
        return reply;
    }

    private async apply({ action, member, target, text, amount, allowed }: RoomRequest): Promise<string> {
        const { guild } = member;
        const channel = member.voice.channel;
        const room = channel && await TempRoom.findOne({ botId: this.botId, channelId: channel.id });
        if (!channel || channel.type !== ChannelType.GuildVoice || !room) {
            throw new BotError("Join a temporary room first.");
        }

        if (action === "info") return `**${channel.name}** is owned by <@${room.ownerId}>.`;

        if (room.ownerId !== member.id) {
            throw new BotError("Only the room owner can do that.");
        }

        const everyone = guild.roles.everyone.id;
        const edit = (id: string, changes: Record<string, boolean | null>) => channel.permissionOverwrites.edit(id, changes);
        const needTarget = () => {
            if (!target) throw new BotError("Pick a member.");
            if (target.id === member.id || target.id === guild.client.user.id) throw new BotError("Pick someone else.");
            return target;
        };
        // room owners must not be able to throw out the people who run the server
        const needRemovable = () => {
            const picked = needTarget();
            if (toAccessMember(picked).isAdmin || picked.id === guild.ownerId) throw new BotError("You cannot remove a server administrator.");
            return picked;
        };

        switch (action) {
            case "name": {
                const name = text!.slice(0, 100);
                // Discord allows two renames per ten minutes and queues the rest
                const done = await Promise.race([
                    channel.setName(name).then(() => true),
                    new Promise<boolean>((resolve) => setTimeout(resolve, 4000, false)),
                ]);
                return done ? `Renamed to **${name}**.` : "Discord limits renaming. The new name will apply in a few minutes.";
            }
            case "status":
                await guild.client.rest.put(`${Routes.channel(channel.id)}/voice-status`, { body: { status: text!.slice(0, 500) } });
                return "Status updated.";
            case "limit":
                await channel.setUserLimit(amount!);
                return amount ? `Limit set to ${amount}.` : "Limit removed.";
            // ponytail: hide changes @everyone only, and roles with their own allow keep access to hidden and locked rooms
            case "lock":
                // people already inside keep their access
                for (const id of channel.members.keys()) await edit(id, { Connect: true, ViewChannel: true });
                room.locked = true;
                await room.save();
                return "Room locked. The chat stays open.";
            case "unlock":
                room.locked = false;
                await room.save();
                // rooms locked by an earlier version denied Connect
                if (channel.permissionOverwrites.cache.get(everyone)?.deny.has(PermissionFlagsBits.Connect)) await edit(everyone, { Connect: null });
                return "Room unlocked.";
            case "hide":
                for (const id of channel.members.keys()) await edit(id, { ViewChannel: true });
                await edit(everyone, { ViewChannel: false });
                return "Room hidden.";
            case "unhide":
                await edit(everyone, { ViewChannel: null });
                return "Room visible.";
            case "chat":
                await edit(everyone, { SendMessages: allowed! });
                return allowed ? "Chat turned on." : "Chat turned off.";
            case "soundboard": {
                await edit(everyone, { UseSoundboard: allowed!, UseExternalSounds: allowed! });
                const applied = await this.reconnect(channel, [...channel.members.values()].filter((item) => !item.user.bot));
                return `${allowed ? "Soundboard allowed in this room." : "Soundboard switched off in this room."}${applied ? "" : " It applies to people when they rejoin."}`;
            }
            case "trust":
                await edit(needTarget().id, { Connect: true, ViewChannel: true });
                return `<@${target!.id}> can always join.`;
            case "untrust": {
                const trusted = needTarget();
                // only removing an allow, so this can never lift a block
                if (!channel.permissionOverwrites.cache.get(trusted.id)?.allow.has(PermissionFlagsBits.Connect)) {
                    throw new BotError("That member is not trusted.");
                }
                await channel.permissionOverwrites.delete(trusted.id);
                return `<@${trusted.id}> is no longer trusted.`;
            }
            case "invite": {
                const guest = needTarget();
                await edit(guest.id, { Connect: true, ViewChannel: true });
                const sent = await guest.send(`<@${member.id}> invited you to **${channel.name}** in **${guild.name}**: ${channel.url}`)
                    .then(() => true, () => false);
                return sent ? `Invited <@${guest.id}>.` : `<@${guest.id}> can join now, but their direct messages are closed.`;
            }
            case "region": {
                const region = text && text !== "auto" ? text : null;
                await channel.setRTCRegion(region);
                return region ? `Voice region set to ${region}.` : "Voice region set to automatic.";
            }
            case "block": {
                const blocked = needRemovable();
                await edit(blocked.id, { Connect: false, ViewChannel: false, SendMessages: false });
                if (blocked.voice.channelId === channel.id) await blocked.voice.disconnect("Blocked from temporary room");
                return `<@${blocked.id}> is blocked.`;
            }
            case "unblock":
                await channel.permissionOverwrites.delete(needTarget().id);
                return `<@${target!.id}> is unblocked.`;
            case "kick": {
                const kicked = needRemovable();
                if (kicked.voice.channelId !== channel.id) throw new BotError("They are not in your room.");
                await kicked.voice.disconnect("Removed by room owner");
                return `Disconnected <@${kicked.id}>.`;
            }
            case "transfer": {
                const next = needTarget();
                if (next.user.bot || next.voice.channelId !== channel.id) throw new BotError("The new owner must be a person in the room.");
                room.ownerId = next.id;
                await room.save();
                await edit(next.id, { Connect: true, ViewChannel: true, SendMessages: true });
                return `<@${next.id}> now owns this room.`;
            }
            case "delete":
                await room.deleteOne();
                await channel.delete("Deleted by room owner");
                return "Room deleted.";
        }
    }
}

export default VoiceService;
