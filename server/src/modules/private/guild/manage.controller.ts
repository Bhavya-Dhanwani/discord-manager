// Importing modules
import { Request, Response } from "express";
import { ChannelType, Guild, GuildMember, NonThreadGuildBasedChannel, OverwriteType, PermissionFlagsBits, PermissionsString, Role } from "discord.js";
import Ok from "../../../shared/responses/Ok.response.js";
import Created from "../../../shared/responses/Created.response.js";
import NotFound from "../../../shared/errors/NotFound.error.js";
import BadRequest from "../../../shared/errors/BadRequest.error.js";
import logEvent from "../../../bot/core/log.service.js";
import { applyEmoji } from "../../../bot/features/channel.emoji.js";
import configStore from "../../../bot/core/config.store.js";
import Forbidden from "../../../shared/errors/Forbidden.error.js";
import { DANGEROUS_PERMISSIONS } from "../../../bot/features/security.rules.js";
import type { Access } from "../../../shared/constants/areas.constants.js";
import type { BotServices } from "../../../bot/core/services.js";
import BotError from "../../../bot/core/errors.js";

const CHANNEL_TYPES = {
    text: ChannelType.GuildText,
    voice: ChannelType.GuildVoice,
    category: ChannelType.GuildCategory,
    announcement: ChannelType.GuildAnnouncement,
    forum: ChannelType.GuildForum,
    stage: ChannelType.GuildStageVoice,
} as const;

// the dashboard's name for a Discord channel type
function kindOf(type: ChannelType) {
    return (Object.keys(CHANNEL_TYPES) as (keyof typeof CHANNEL_TYPES)[]).find((key) => CHANNEL_TYPES[key] === type)
        ?? (type === ChannelType.GuildMedia ? "forum" : "text");
}

// class to handle creating and editing a server's roles, channels and members
class ManageController {
    private guild(res: Response) {
        return res.locals.guild as Guild;
    }

    private log(res: Response, message: string) {
        return logEvent((res.locals.services as BotServices).botId, this.guild(res), "dashboard", message);
    }

    // limited access must not be a way to hand out staff powers
    private guardPowers(res: Response, ...held: (bigint | readonly string[] | undefined)[]) {
        if ((res.locals.access as Access).full) return;
        const bits = (value: bigint | readonly string[] | undefined) => typeof value === "bigint" ? value
            : (value ?? []).reduce((total, name) => total | (PermissionFlagsBits[name as PermissionsString] ?? 0n), 0n);
        if (held.some((value) => bits(value) & DANGEROUS_PERMISSIONS)) {
            throw new Forbidden("This involves staff powers, which needs full access");
        }
    }

    private findRole(req: Request, res: Response): Role {
        const role = this.guild(res).roles.cache.get(String(req.params.roleId));
        if (!role) throw new NotFound("Role not found");
        return role;
    }

    private findChannel(req: Request, res: Response): NonThreadGuildBasedChannel {
        const channel = this.guild(res).channels.cache.get(String(req.params.channelId));
        if (!channel || channel.isThread()) throw new NotFound("Channel not found");
        return channel;
    }

    // the whole member list is needed for counts and role lists; Discord is only asked when it is incomplete
    private async allMembers(res: Response) {
        const guild = this.guild(res);
        if (guild.members.cache.size < guild.memberCount) await guild.members.fetch().catch(() => {});
        return guild.members.cache;
    }

    private describeMember(member: GuildMember) {
        return {
            id: member.id,
            name: member.displayName,
            tag: member.user.tag,
            avatarUrl: member.displayAvatarURL({ size: 64 }),
            bot: member.user.bot,
            roleIds: [...member.roles.cache.keys()].filter((id) => id !== member.guild.id),
            inVoice: Boolean(member.voice.channelId),
            timedOut: member.isCommunicationDisabled(),
            createdAt: member.user.createdTimestamp,
        };
    }

    private async findMember(req: Request, res: Response) {
        const userId = String(req.params.userId);
        const member = /^\d{17,20}$/.test(userId) ? await this.guild(res).members.fetch(userId).catch(() => null) : null;
        if (!member) throw new NotFound("Member not found");
        return member;
    }

    // names and pictures only, for choosing a person anywhere in the dashboard
    memberNames = async (req: Request, res: Response) => {
        const wanted = String(req.query.q ?? "").trim().toLowerCase();
        const ids = String(req.query.ids ?? "").split(",").filter(Boolean);
        const all = await this.allMembers(res);
        const found = [...all.values()].filter((member) => ids.length ? ids.includes(member.id)
            : Boolean(wanted) && `${member.displayName} ${member.user.username} ${member.id}`.toLowerCase().includes(wanted));
        return Ok(res, "Members fetched", {
            members: found.slice(0, ids.length ? 100 : 10).map((member) => ({
                id: member.id, name: member.displayName, tag: member.user.username, avatarUrl: member.displayAvatarURL({ size: 64 }),
            })),
        });
    };

    listRoles = async (req: Request, res: Response) => {
        await this.allMembers(res);
        const roles = [...this.guild(res).roles.cache.values()]
            .sort((a, b) => b.position - a.position)
            .map((role) => ({
                id: role.id,
                name: role.name,
                color: role.hexColor,
                hoist: role.hoist,
                mentionable: role.mentionable,
                permissions: role.permissions.toArray(),
                editable: role.editable && !role.managed,
                memberCount: role.members.size,
            }));
        return Ok(res, "Roles fetched", { roles });
    };

    createRole = async (req: Request, res: Response) => {
        const { color, ...options } = req.body;
        this.guardPowers(res, options.permissions);
        const role = await this.guild(res).roles.create({ ...options, colors: { primaryColor: color } });
        await this.log(res, `Created the role ${role.name}.`);
        return Created(res, "Role created");
    };

    updateRole = async (req: Request, res: Response) => {
        const role = this.findRole(req, res);
        const { color, ...options } = req.body;
        this.guardPowers(res, role.permissions.bitfield, options.permissions);
        // @everyone only allows its permissions to change
        await role.edit(role.id === role.guild.id ? { permissions: options.permissions } : { ...options, colors: { primaryColor: color } });
        await this.log(res, `Edited the role ${role.name}.`);
        return Ok(res, "Role saved");
    };

    deleteRole = async (req: Request, res: Response) => {
        const role = this.findRole(req, res);
        this.guardPowers(res, role.permissions.bitfield);
        await role.delete();
        await this.log(res, `Deleted the role ${role.name}.`);
        return Ok(res, "Role deleted");
    };

    // moves a role one step up or down the list
    moveRole = async (req: Request, res: Response) => {
        const role = this.findRole(req, res);
        const target = role.position + (req.body.direction === "up" ? 1 : -1);
        if (target < 1 || target >= role.guild.members.me!.roles.highest.position) {
            throw new BadRequest("The role cannot move further. The bot can only order roles below its own.");
        }
        await role.setPosition(target);
        await this.log(res, `Moved the role ${role.name} ${req.body.direction}.`);
        return Ok(res, "Role moved");
    };

    // who is changing the member list from the dashboard, and how far their access reaches
    private sidebarActor(res: Response) {
        return { name: "The dashboard", plainOnly: !(res.locals.access as Access).full };
    }

    sidebar = async (_req: Request, res: Response) => {
        const found = await this.allMembers(res);
        const guild = this.guild(res);
        const { sidebar } = res.locals.services as BotServices;
        // enough people to preview the list; large servers are cut off
        const members = [...found.values()].slice(0, 200).map((member) => ({
            id: member.id, name: member.displayName, avatarUrl: member.displayAvatarURL({ size: 64 }), bot: member.user.bot,
            roleIds: [...member.roles.cache.keys()].filter((id) => id !== guild.id),
        }));
        return Ok(res, "Member list fetched", {
            roles: sidebar.view(guild, this.sidebarActor(res)), members, total: guild.memberCount, icons: guild.features.includes("ROLE_ICONS"),
        });
    };

    // saves which roles are shown separately and the order of those that are
    saveSidebar = async (req: Request, res: Response) => {
        const guild = this.guild(res);
        const { sidebar } = res.locals.services as BotServices;
        const { shown, order } = req.body as { shown: { roleId: string; shown: boolean }[]; order: string[] };
        const refused = (error: Error) => {
            throw error instanceof BotError ? new BadRequest(error.message) : new BadRequest(`Discord refused the change: ${error.message}`);
        };
        await sidebar.setShown(guild, shown, this.sidebarActor(res)).catch(refused);
        if (order.length) await sidebar.arrange(guild, order, this.sidebarActor(res)).catch(refused);
        return Ok(res, "Member list saved");
    };

    styleSidebarRole = async (req: Request, res: Response) => {
        const { sidebar } = res.locals.services as BotServices;
        await sidebar.style(this.guild(res), String(req.params.roleId), req.body, this.sidebarActor(res)).catch((error: Error) => {
            throw error instanceof BotError ? new BadRequest(error.message) : new BadRequest(`Discord refused the change: ${error.message}`);
        });
        return Ok(res, "Role saved");
    };

    // reorders the roles below the bot to match the given top to bottom list
    orderRoles = async (req: Request, res: Response) => {
        const guild = this.guild(res);
        const ceiling = guild.members.me!.roles.highest.position;
        const movable = guild.roles.cache.filter((role) => role.id !== guild.id && role.position < ceiling);
        const wanted = (req.body.roleIds as string[]).filter((id) => movable.has(id));
        if (wanted.length !== movable.size) throw new BadRequest("The role list changed. Reload and try again.");
        await guild.roles.setPositions(wanted.map((id, index) => ({ role: id, position: wanted.length - index })));
        await this.log(res, "Reordered the roles.");
        return Ok(res, "Roles reordered");
    };

    // applies a new channel order, moving channels between categories where asked
    orderChannels = async (req: Request, res: Response) => {
        const guild = this.guild(res);
        const items = req.body.channels as { id: string; parentId: string }[];
        const counters = new Map<string, number>();
        const positions = items.map((item) => {
            const channel = guild.channels.cache.get(item.id);
            const parent = item.parentId ? guild.channels.cache.get(item.parentId) : null;
            if (!channel || channel.isThread()) throw new BadRequest("A channel no longer exists. Reload and try again.");
            if (item.parentId && parent?.type !== ChannelType.GuildCategory) throw new BadRequest("Channels can only be placed inside categories.");
            // positions are counted separately for categories, text-like and voice channels
            const group = channel.type === ChannelType.GuildCategory ? "category" : `${item.parentId}:${channel.isVoiceBased() ? "voice" : "text"}`;
            const position = counters.get(group) ?? 0;
            counters.set(group, position + 1);
            return {
                channel: item.id,
                position,
                ...(channel.type !== ChannelType.GuildCategory && (channel.parentId ?? "") !== item.parentId
                    && { parent: item.parentId || null, lockPermissions: false }),
            };
        });
        await guild.channels.setPositions(positions);
        await this.log(res, "Reordered the channels.");
        return Ok(res, "Channels reordered");
    };

    listChannels = async (req: Request, res: Response) => {
        const channels = [...this.guild(res).channels.cache.values()]
            .filter((channel): channel is NonThreadGuildBasedChannel => !channel.isThread())
            .sort((a, b) => a.rawPosition - b.rawPosition)
            .map((channel) => ({
                id: channel.id,
                name: channel.name,
                type: kindOf(channel.type),
                parentId: channel.parentId,
                topic: "topic" in channel ? channel.topic ?? "" : "",
                overwrites: channel.permissionOverwrites.cache.map((item) => ({
                    id: item.id,
                    type: item.type === 0 ? "role" : "member",
                    name: item.type === 0
                        ? channel.guild.roles.cache.get(item.id)?.name ?? item.id
                        : channel.guild.members.cache.get(item.id)?.displayName ?? item.id,
                    allow: item.allow.toArray(),
                    deny: item.deny.toArray(),
                })),
            }));
        return Ok(res, "Channels fetched", { channels });
    };

    createChannel = async (req: Request, res: Response) => {
        const { name, type, parentId, topic, hidden } = req.body;
        const guild = this.guild(res);
        const channel = await guild.channels.create({
            name,
            type: CHANNEL_TYPES[type as keyof typeof CHANNEL_TYPES],
            parent: type === "category" ? null : parentId || null,
            topic: ["text", "announcement", "forum"].includes(type) ? topic : undefined,
            // a private channel starts hidden from everyone but the bot; roles are added afterwards
            permissionOverwrites: hidden ? [
                { id: guild.roles.everyone.id, type: OverwriteType.Role, deny: [PermissionFlagsBits.ViewChannel] },
                { id: guild.client.user.id, type: OverwriteType.Member, allow: [PermissionFlagsBits.ViewChannel] },
            ] : undefined,
        });
        await this.log(res, `Created the channel ${channel.name}.`);
        return Created(res, "Channel created");
    };

    // adds, changes or (with an empty emoji) removes the emoji in front of a channel name
    channelEmoji = async (req: Request, res: Response) => {
        const channel = this.findChannel(req, res);
        const { clock } = await configStore.get((res.locals.services as BotServices).botId, channel.guild.id);
        const message = await applyEmoji(channel, req.body.emoji, "the dashboard", undefined, clock.channels.map((item) => item.id));
        await this.log(res, `Changed the name of ${channel.name}.`);
        return Ok(res, message.replaceAll("**", ""));
    };

    updateChannel = async (req: Request, res: Response) => {
        const channel = this.findChannel(req, res);
        const { name, parentId, topic } = req.body;
        await channel.edit({
            name,
            ...(channel.type !== ChannelType.GuildCategory && { parent: parentId || null, lockPermissions: false }),
            ...("topic" in channel && { topic }),
        });
        await this.log(res, `Edited the channel ${channel.name}.`);
        return Ok(res, "Channel saved");
    };

    deleteChannel = async (req: Request, res: Response) => {
        const channel = this.findChannel(req, res);
        await channel.delete();
        await this.log(res, `Deleted the channel ${channel.name}.`);
        return Ok(res, "Channel deleted");
    };

    setOverwrite = async (req: Request, res: Response) => {
        const channel = this.findChannel(req, res);
        const targetId = String(req.params.targetId);
        const target = req.body.type === "role"
            ? channel.guild.roles.cache.get(targetId)
            : await channel.guild.members.fetch(targetId).catch(() => null);
        if (!target) throw new NotFound("Role or member not found");
        const permissions = req.body.permissions as Partial<Record<PermissionsString, boolean | null>>;
        if (!Object.keys(permissions).every((key) => key in PermissionFlagsBits)) throw new BadRequest("Unknown permission");
        this.guardPowers(res, Object.keys(permissions).filter((key) => permissions[key as PermissionsString] === true));
        await channel.permissionOverwrites.edit(target, permissions);
        await this.log(res, `Changed permissions in ${channel.name}.`);
        return Ok(res, "Permissions saved");
    };

    deleteOverwrite = async (req: Request, res: Response) => {
        const channel = this.findChannel(req, res);
        const targetId = String(req.params.targetId);
        if (!channel.permissionOverwrites.cache.has(targetId)) throw new NotFound("Permission entry not found");
        await channel.permissionOverwrites.delete(targetId);
        await this.log(res, `Removed a permission entry from ${channel.name}.`);
        return Ok(res, "Permissions removed");
    };

    searchMembers = async (req: Request, res: Response) => {
        const guild = this.guild(res);
        const query = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 100) : "";
        const roleId = typeof req.query.role === "string" ? req.query.role : "";
        const found = roleId
            ? [...(await this.allMembers(res)).values()].filter((member) => member.roles.cache.has(roleId)).slice(0, 200)
            : /^\d{17,20}$/.test(query)
                ? [await guild.members.fetch(query).catch(() => null)].filter((member) => member !== null)
                : query
                    ? [...(await guild.members.search({ query, limit: 50 })).values()]
                    : [...(await this.allMembers(res)).values()].slice(0, 100);
        return Ok(res, "Members fetched", { members: found.map((member) => this.describeMember(member)) });
    };

    memberAction = async (req: Request, res: Response) => {
        const services = res.locals.services as BotServices;
        const userId = String(req.params.userId);
        if (!/^\d{17,20}$/.test(userId)) throw new NotFound("Member not found");
        const target = await this.guild(res).members.fetch(userId).catch(() => null);
        if (target) this.guardPowers(res, target.permissions.bitfield);
        const summary = await services.moderation.run(this.guild(res), { ...req.body, userId });
        return Ok(res, summary);
    };

    memberRole = (add: boolean) => async (req: Request, res: Response) => {
        const [member, role] = [await this.findMember(req, res), this.findRole(req, res)];
        this.guardPowers(res, role.permissions.bitfield);
        await member.roles[add ? "add" : "remove"](role);
        await this.log(res, `${add ? "Gave" : "Removed"} ${role.name} ${add ? "to" : "from"} ${member.user.tag}.`);
        return Ok(res, add ? "Role given" : "Role removed");
    };
}

export default ManageController;
