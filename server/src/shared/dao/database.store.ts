// Importing modules
import mongoose, { isValidObjectId } from "mongoose";
import Bot from "../models/bot.model.js";
import Log, { logSchema } from "../models/log.model.js";
import FormResponse, { formResponseSchema } from "../models/formResponse.model.js";
import { decrypt } from "../utils/crypto.util.js";

/** What a bot can keep in a database of its owner's: its activity log, or the answers to its forms. */
const KINDS = {
    logs: { field: "logDb", model: Log, schema: logSchema, name: "Log" },
    forms: { field: "formsDb", model: FormResponse, schema: formResponseSchema, name: "FormResponse" },
} as const;

export type DataKind = keyof typeof KINDS;
type ModelOf<K extends DataKind> = typeof KINDS[K]["model"];

const RETRY_MS = 60_000;
const MOVE_AT_ONCE = 500;
const open = new Map<string, Promise<{ model: unknown; close: () => Promise<void> }>>();

// connects to a bot's own database, with few connections so each one costs little memory
async function connect<K extends DataKind>(kind: K, address: string) {
    const { schema, name } = KINDS[kind];
    // an address without a database name would otherwise write into "test"
    const named = /^[^/]*\/\/[^/]+\/[^?]+/.test(address);
    const connection = mongoose.createConnection(address, { maxPoolSize: 2, minPoolSize: 0, maxIdleTimeMS: 60_000, serverSelectionTimeoutMS: 8000, ...(!named && { dbName: "discord-manager-logs" }) });
    try {
        await connection.asPromise();
        const model = connection.model(name, schema as mongoose.Schema) as unknown as ModelOf<K>;
        // building the indexes also shows that this user may write there
        await model.init();
        return { model, close: () => connection.close() };
    } catch (error) {
        await connection.close().catch(() => {});
        throw error;
    }
}

/** The model holding this bot's data: in its own database if one was added, else the platform's. */
async function modelFor<K extends DataKind>(kind: K, botId: string): Promise<ModelOf<K>> {
    const { field, model } = KINDS[kind];
    if (!isValidObjectId(botId)) return model;
    const key = `${kind}:${botId}`;
    let found = open.get(key);
    if (!found) {
        const bot = await Bot.findById(botId).select(`+${field}`).lean();
        const address = bot?.[field];
        if (!address) return model;
        found = open.get(key);
        if (!found) {
            found = connect(kind, decrypt(address));
            open.set(key, found);
            // a database that was unreachable is tried again later, not on every entry
            found.catch(() => setTimeout(() => open.delete(key), RETRY_MS).unref());
        }
    }
    return (await found).model as ModelOf<K>;
}

// drops the connections, after an address changed or the bot was removed
async function forget(botId: string, ...kinds: DataKind[]) {
    for (const kind of kinds.length ? kinds : Object.keys(KINDS) as DataKind[]) {
        const key = `${kind}:${botId}`;
        const found = open.get(key);
        open.delete(key);
        await found?.then((item) => item.close()).catch(() => {});
    }
}

/**
 * Moves a bot's records from one database to another. Each batch is removed only after it is safely
 * in the new place, so a failure part way loses nothing and running it again finishes the job.
 */
async function move(botId: string, from: typeof FormResponse, to: typeof FormResponse) {
    // two addresses can name one database, where "moving" would delete everything, so that is tested first
    const probe = await to.create({ botId: "probe", guildId: "probe", formId: "probe", userId: "probe", userName: "probe" });
    const same = await from.exists({ _id: probe._id });
    await to.deleteOne({ _id: probe._id });
    if (same) return false;
    for (;;) {
        const batch = await from.find({ botId }).limit(MOVE_AT_ONCE).lean();
        if (!batch.length) return true;
        // replacing by id makes a repeated move harmless
        await to.bulkWrite(batch.map((item) => ({ replaceOne: { filter: { _id: item._id }, replacement: item as never, upsert: true } })));
        await from.deleteMany({ _id: { $in: batch.map((item) => item._id) } });
    }
}

const logsFor = (botId: string) => modelFor("logs", botId);
const formsFor = (botId: string) => modelFor("forms", botId);

export { connect, forget, move, logsFor, formsFor };
