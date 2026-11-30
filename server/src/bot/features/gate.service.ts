// Importing modules
import { Guild, GuildBasedChannel, GuildMember, OverwriteType, PartialGuildMember } from "discord.js";
import configStore from "../core/config.store.js";
import logger from "../../shared/config/logger.config.js";
import type { GuildConfig } from "../../shared/schemas/guildConfig.schema.js";

// in the few channels they may see, newcomers read but do not talk
const OPEN = { ViewChannel: true, ReadMessageHistory: true, SendMessages: false, SendMessagesInThreads: false, CreatePublicThreads: false, CreatePrivateThreads: false, AddReactions: false };
const SHUT = { ViewChannel: false, Connect: false, SendMessages: false, SendMessagesInThreads: false };

/**
 * Keeps unverified newcomers out. They get one role that closes every channel except a few, and
 * lose it the moment they receive the verification role, whether from this bot's button or from
 * Wick. Everyone who is already verified is left exactly as they were.
 */
class GateService {
    constructor(private botId: string) {}

    private async settings(guild: Guild) {
        const config = await configStore.get(this.botId, guild.id);
        const role = config.security.gate ? guild.roles.cache.get(config.security.unverifiedRoleId) : undefined;
        return { config, role };
    }

    // channels the owner opened, and any made for verifying, such as the one Wick makes
    private isOpen(channel: GuildBasedChannel, config: GuildConfig) {
        return config.security.openChannelIds.includes(channel.id) || /verif/i.test(channel.name);
    }

    private async close(channel: GuildBasedChannel, roleId: string, config: GuildConfig) {
        if (channel.isThread() || !("permissionOverwrites" in channel)) return true;
        const open = this.isOpen(channel, config);
        // a ticket opened from the support channel has to be writable
        const answers = open ? { ...OPEN, ...(channel.id === config.tickets.channelId && { SendMessagesInThreads: true }) } : SHUT;
        return channel.permissionOverwrites.edit(roleId, answers, { type: OverwriteType.Role }).then(() => true, () => false);
    }

    // a channel made later is closed to newcomers as well
    async onChannel(channel: GuildBasedChannel) {
        const { config, role } = await this.settings(channel.guild);
        if (role) await this.close(channel, role.id, config);
    }

    async onJoin(member: GuildMember) {
        const { config, role } = await this.settings(member.guild);
        if (!role || member.user.bot || member.roles.cache.has(config.community.verifyRoleId)) return;
        await member.roles.add(role, "Not verified yet").catch((error) => logger.warn({ err: error }, "Could not hold a newcomer at the gate"));
    }

    async onUpdate(member: GuildMember | PartialGuildMember) {
        const { config } = await this.settings(member.guild);
        const held = config.security.unverifiedRoleId;
        if (held && config.community.verifyRoleId && member.roles.cache.has(config.community.verifyRoleId) && member.roles.cache.has(held)) {
            await member.roles.remove(held, "Verified").catch((error) => logger.warn({ err: error }, "Could not open the gate for a verified member"));
        }
    }

    /**
     * Brings the server in line with the settings: every channel closed while the gate is on, and
     * nobody left holding the role once it is off or they are verified. Returns the failed channels.
     */
    async sync(guild: Guild) {
        const { config, role } = await this.settings(guild);
        const held = guild.roles.cache.get(config.security.unverifiedRoleId);
        let failed = 0;
        if (role) {
            for (const channel of guild.channels.cache.values()) if (!await this.close(channel, role.id, config)) failed++;
        }
        if (held) {
            for (const member of held.members.values()) {
                if (!role) await member.roles.remove(held.id, "Verification switched off").catch(() => {});
                else await this.onUpdate(member);
            }
        }
        return failed;
    }
}

export default GateService;
