// Importing modules
import mongoose from "mongoose";

// staff's decision about two accounts: the same person, or checked and unrelated
const altLinkSchema = new mongoose.Schema({
    botId: { type: String, required: true },
    guildId: { type: String, required: true },
    // the two account ids, smaller first, so a pair is stored once
    first: { type: String, required: true },
    second: { type: String, required: true },
    status: { type: String, enum: ["linked", "cleared"], required: true },
    by: { type: String, default: "" },
}, { timestamps: true });

altLinkSchema.index({ botId: 1, guildId: 1, first: 1, second: 1 }, { unique: true });

const AltLink = mongoose.model("AltLink", altLinkSchema);

export default AltLink;
