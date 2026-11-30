// Importing modules
import GuildConfigModel from "../../shared/models/guildConfig.model.js";
import guildConfigSchema, { GuildConfig } from "../../shared/schemas/guildConfig.schema.js";

/**
 * Reads and writes server settings with an in-memory cache, because every message needs them.
 * ponytail: the cache assumes a single server process; use pub/sub invalidation if you run several.
 */
class ConfigStore {
    private cache = new Map<string, GuildConfig>();

    // current settings, with defaults filled in
    async get(botId: string, guildId: string): Promise<GuildConfig> {
        const key = `${botId}:${guildId}`;
        let config = this.cache.get(key);
        if (!config) {
            const doc = await GuildConfigModel.findOne({ botId, guildId }).lean();
            config = guildConfigSchema.parse(doc?.settings ?? {});
            this.cache.set(key, config);
        }
        return config;
    }

    // replaces the given sections and validates the result as a whole
    async update(botId: string, guildId: string, changes: Record<string, unknown>) {
        const config = guildConfigSchema.parse({ ...(await this.get(botId, guildId)), ...changes });
        await GuildConfigModel.updateOne({ botId, guildId }, { settings: config }, { upsert: true });
        this.cache.set(`${botId}:${guildId}`, config);
        return config;
    }

    // next running number for cases or tickets
    async next(botId: string, guildId: string, counter: "caseSeq" | "ticketSeq") {
        const doc = await GuildConfigModel.findOneAndUpdate(
            { botId, guildId },
            { $inc: { [counter]: 1 } },
            { upsert: true, returnDocument: "after" },
        );
        return doc[counter];
    }

    // forgets everything about a removed bot
    forget(botId: string) {
        for (const key of this.cache.keys()) {
            if (key.startsWith(`${botId}:`)) this.cache.delete(key);
        }
    }
}

export default new ConfigStore();
