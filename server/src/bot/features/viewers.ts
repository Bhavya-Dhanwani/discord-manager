// Importing modules
import { Guild, OverwriteType } from "discord.js";
import GuildConfigModel from "../../shared/models/guildConfig.model.js";
import configStore from "../core/config.store.js";
import logger from "../../shared/config/logger.config.js";
import { grantedTargets } from "./ticket.access.js";
import type { Permission } from "../../shared/constants/permissions.constants.js";

/**
 * Lets those given "read logs" or "read transcripts" into the matching channel, and takes that
 * access away again when the dashboard does.
 */
async function syncViewers(botId: string, guild: Guild) {
    const config = await configStore.get(botId, guild.id);
    const stored = await GuildConfigModel.findOne({ botId, guildId: guild.id }).select("logViewers transcriptViewers workViewers").lean();
    // every rank of every department may read the worklogs
    const ranks = config.staff.departments.flatMap((item) => [...item.roleIds, item.baseRoleId]).filter((id) => guild.roles.cache.has(id));
    const rooms: [field: "logViewers" | "transcriptViewers" | "workViewers", channelIds: string[], wanted: Permission[], extra?: string[]][] = [
        ["workViewers", [config.staff.workForumId, ...config.staff.roomIds], ["staff.manage"], ranks],
        ["logViewers", [config.general.logChannelId], ["logs.view"]],
        ["transcriptViewers", [config.tickets.transcriptChannelId], ["tickets.bypass", "tickets.transcripts"]],
    ];

    for (const [field, channelIds, wanted, extra = []] of rooms) {
        const channels = channelIds.map((id) => guild.channels.cache.get(id)).filter((channel) => channel !== undefined && !channel.isThread());
        if (!channels.length) continue;
        const granted = grantedTargets(guild, config, wanted);
        const targets = [...granted, ...[...new Set(extra)].filter((id) => !granted.some((item) => item.id === id)).map((id) => ({ id, type: OverwriteType.Role }))];
        const gone = (stored?.[field] ?? []).filter((id) => !targets.some((target) => target.id === id));
        const failed = new Set<string>();
        for (const channel of channels) {
            if (!channel || channel.isThread()) continue;
            for (const target of targets) {
                await channel.permissionOverwrites.edit(target.id, { ViewChannel: true, ReadMessageHistory: true }, { type: target.type })
                    .catch((error) => logger.warn({ err: error }, "Could not let someone into a private channel"));
            }
            for (const id of gone) {
                if (!channel.permissionOverwrites.cache.has(id)) continue;
                await channel.permissionOverwrites.edit(id, { ViewChannel: null, ReadMessageHistory: null }).catch(() => failed.add(id));
            }
        }
        await GuildConfigModel.updateOne({ botId, guildId: guild.id }, { [field]: [...targets.map((target) => target.id), ...failed] }, { upsert: true });
    }
}

export default syncViewers;
