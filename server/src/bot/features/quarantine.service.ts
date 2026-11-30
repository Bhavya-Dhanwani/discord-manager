// Importing modules
import { Guild, GuildBasedChannel, GuildMember, OverwriteType, PermissionFlagsBits, Role, TextChannel, ChannelType } from "discord.js";
import Case from "../../shared/models/case.model.js";
import configStore from "../core/config.store.js";
import BotError from "../core/errors.js";
import { DANGEROUS_PERMISSIONS } from "./security.rules.js";
import { isGranted } from "../core/access.js";

const { ViewChannel, SendMessages, ReadMessageHistory } = PermissionFlagsBits;

/**
 * Isolates a member by swapping all their roles for one that only sees the jail channel, and puts
 * the old roles back on release.
 * ponytail: roles Discord manages itself (such as booster) cannot be removed and may still grant access.
 */
class QuarantineService {
    private pending = new Set<string>();

    constructor(private botId: string) {}

    private active(guildId: string, userId: string) {
        return Case.findOne({ botId: this.botId, guildId, userId, type: "quarantine", active: true }).sort({ number: -1 });
    }

    // the quarantine role, created on first use
    private async role(guild: Guild): Promise<Role> {
        const { security } = await configStore.get(this.botId, guild.id);
        let role = guild.roles.cache.get(security.quarantineRoleId);
        if (!role) {
            role = await guild.roles.create({ name: "Quarantine", permissions: [], reason: "Quarantine setup" });
            await configStore.update(this.botId, guild.id, { security: { ...security, quarantineRoleId: role.id } });
        }
        if (role.permissions.bitfield & DANGEROUS_PERMISSIONS) throw new BotError("The quarantine role has staff powers. Remove them first.");
        if (!role.editable) throw new BotError("Move my role above the quarantine role.");
        return role;
    }

    // the one channel quarantined members see, created on first use
    private async jail(guild: Guild, role: Role): Promise<TextChannel> {
        const config = await configStore.get(this.botId, guild.id);
        let channel = guild.channels.cache.get(config.security.jailChannelId) as TextChannel | undefined;
        if (!channel) {
            // those who may quarantine can read and answer in the jail
            const staff = config.permissions
                .filter((grant) => grant.allow.some((item) => item === "mod.quarantine" || item === "bypass.all"))
                .filter((grant) => (grant.type === "role" ? guild.roles.cache.has(grant.targetId) : guild.members.cache.has(grant.targetId)))
                .map((grant) => ({ id: grant.targetId, type: grant.type === "role" ? OverwriteType.Role : OverwriteType.Member, allow: [ViewChannel, SendMessages, ReadMessageHistory] }));
            channel = await guild.channels.create({
                name: "jail",
                type: ChannelType.GuildText,
                permissionOverwrites: [
                    { id: guild.roles.everyone.id, type: OverwriteType.Role, deny: [ViewChannel] },
                    { id: guild.client.user.id, type: OverwriteType.Member, allow: [ViewChannel, SendMessages, ReadMessageHistory] },
                    { id: role.id, type: OverwriteType.Role, allow: [ViewChannel, SendMessages, ReadMessageHistory] },
                    ...staff,
                ],
                reason: "Quarantine setup",
            });
            await configStore.update(this.botId, guild.id, { security: { ...(await configStore.get(this.botId, guild.id)).security, jailChannelId: channel.id } });
        }
        return channel;
    }

    // makes one channel invisible to the quarantine role, or visible if it is the jail
    private async seal(channel: GuildBasedChannel, role: Role, jailId: string) {
        if (channel.isThread()) return;
        const current = channel.permissionOverwrites.cache.get(role.id);
        if (channel.id === jailId) {
            if (current?.allow.has(ViewChannel)) return;
            await channel.permissionOverwrites.edit(role.id, { ViewChannel: true, SendMessages: true, ReadMessageHistory: true }, { type: OverwriteType.Role });
        } else if (!current?.deny.has(ViewChannel)) {
            await channel.permissionOverwrites.edit(role.id, { ViewChannel: false, SendMessages: false, Connect: false }, { type: OverwriteType.Role });
        }
    }

    // creates the role and jail and hides every other channel from the role
    async prepare(guild: Guild) {
        const role = await this.role(guild);
        const jail = await this.jail(guild, role);
        let failed = 0;
        for (const channel of guild.channels.cache.values()) {
            await this.seal(channel, role, jail.id).catch(() => failed++);
        }
        if (failed) throw new BotError(`I could not hide ${failed} channel(s) from the quarantine role. Check my channel permissions.`);
        return { role, jail };
    }

    // channels made later are hidden too
    async onChannelCreate(channel: GuildBasedChannel) {
        const { security } = await configStore.get(this.botId, channel.guild.id);
        const role = channel.guild.roles.cache.get(security.quarantineRoleId);
        if (role) await this.seal(channel, role, security.jailChannelId);
    }

    // swaps the member's roles for the quarantine role and returns what to give back later
    async apply(member: GuildMember, reason: string) {
        const { guild } = member;
        const key = `${guild.id}:${member.id}`;
        if (this.pending.has(key) || await this.active(guild.id, member.id)) throw new BotError("That member is already in quarantine.");
        this.pending.add(key);
        try {
            const { role, jail } = await this.prepare(guild);
            const held = [...member.roles.cache.values()].filter((item) => item.id !== guild.id && item.id !== role.id);
            const removable = held.filter((item) => !item.managed);
            if (removable.some((item) => !item.editable)) throw new BotError("That member has a role above mine.");
            await member.roles.set([...held.filter((item) => item.managed).map((item) => item.id), role.id], reason);
            if (member.voice.channelId) await member.voice.disconnect(reason).catch(() => {});

            // entries naming the member beat any role, so those are closed as well
            const viewIds: string[] = [];
            for (const channel of guild.channels.cache.values()) {
                if (channel.isThread() || channel.id === jail.id) continue;
                if (!channel.permissionOverwrites.cache.get(member.id)?.allow.has(ViewChannel)) continue;
                await channel.permissionOverwrites.edit(member.id, { ViewChannel: false }, { type: OverwriteType.Member })
                    .then(() => viewIds.push(channel.id), () => {});
            }
            return { roleIds: removable.map((item) => item.id), viewIds };
        } finally {
            this.pending.delete(key);
        }
    }

    // restores the saved roles
    async release(member: GuildMember, actor: GuildMember | undefined, reason: string) {
        const { guild } = member;
        const record = await this.active(guild.id, member.id);
        if (!record) throw new BotError("That member is not in quarantine.");
        const saved = record.roleIds
            .map((id) => guild.roles.cache.get(id))
            .filter((role): role is Role => Boolean(role?.editable));
        // releasing must not let someone restore a person who outranked them before quarantine
        if (actor && actor.id !== guild.ownerId && saved.some((role) => role.position >= actor.roles.highest.position)) {
            throw new BotError("Their old roles are at or above yours. Ask someone higher.");
        }

        const { security } = await configStore.get(this.botId, guild.id);
        const kept = [...member.roles.cache.keys()].filter((id) => id !== guild.id && id !== security.quarantineRoleId);
        await member.roles.set([...new Set([...kept, ...saved.map((role) => role.id)])], reason);
        for (const id of record.viewIds) {
            const channel = guild.channels.cache.get(id);
            if (channel && !channel.isThread()) {
                await channel.permissionOverwrites.edit(member.id, { ViewChannel: true }, { type: OverwriteType.Member }).catch(() => {});
            }
        }
        await Case.updateMany({ botId: this.botId, guildId: guild.id, userId: member.id, type: "quarantine" }, { active: false });
    }

    // leaving and rejoining must not end a quarantine
    async rejoin(member: GuildMember) {
        if (!(await this.active(member.guild.id, member.id))) return;
        const { role } = await this.prepare(member.guild);
        await member.roles.add(role, "Still in quarantine");
    }
}

export default QuarantineService;
