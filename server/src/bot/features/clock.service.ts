// Importing modules
import { Guild } from "discord.js";
import configStore from "../core/config.store.js";
import logger from "../../shared/config/logger.config.js";

// Discord allows two renames of a channel in ten minutes
const EVERY = 5.5 * 60_000;

// the name a clock channel should have right now
function clockName(template: string, timeZone: string, members: number, now = new Date()) {
    return template
        .replaceAll("{time}", new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit" }).format(now))
        .replaceAll("{date}", new Intl.DateTimeFormat("en-GB", { timeZone, weekday: "short", day: "numeric", month: "short" }).format(now))
        .replaceAll("{members}", String(members))
        .slice(0, 100);
}

/**
 * Keeps channels named after the time, date and member count up to date.
 */
class ClockService {
    private renamed = new Map<string, number>();

    constructor(private botId: string) {}

    async tick(guild: Guild, now = Date.now()) {
        const { clock } = await configStore.get(this.botId, guild.id);
        if (!clock.enabled) return;
        for (const item of clock.channels) {
            const channel = guild.channels.cache.get(item.id);
            if (!channel || channel.isThread() || now - (this.renamed.get(item.id) ?? 0) < EVERY) continue;
            const name = clockName(item.template, clock.timezone, guild.memberCount, new Date(now));
            if (channel.name === name) continue;
            this.renamed.set(item.id, now);
            // not awaited: a rate limited rename waits inside the library
            void channel.setName(name, "Server clock").catch((error) => logger.debug({ err: error }, "Could not rename a clock channel"));
        }
    }
}

export { clockName };
export default ClockService;
