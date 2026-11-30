// Importing modules
import mongoose from "mongoose";

// settings of one bot in one server; the shape of `settings` is enforced by guildConfig.schema
const guildConfigModelSchema = new mongoose.Schema({
    botId: { type: String, required: true },
    guildId: { type: String, required: true },
    settings: { type: mongoose.Schema.Types.Mixed, default: {} },
    caseSeq: { type: Number, default: 0 },
    ticketSeq: { type: Number, default: 0 },
    // who currently has the voice bypass entry on the voice channels
    voiceBypass: { type: [String], default: [] },
    // who was let into the transcript and log channels through the dashboard
    logViewers: { type: [String], default: [] },
    transcriptViewers: { type: [String], default: [] },
    workViewers: { type: [String], default: [] },
}, { minimize: false });

guildConfigModelSchema.index({ botId: 1, guildId: 1 }, { unique: true });

const GuildConfigModel = mongoose.model("GuildConfig", guildConfigModelSchema);

export default GuildConfigModel;
