// Importing modules
import mongoose from "mongoose";

// one moderation action; warnings stay `active` until removed
const caseSchema = new mongoose.Schema({
    botId: { type: String, required: true },
    guildId: { type: String, required: true },
    number: { type: Number, required: true },
    type: { type: String, required: true },
    userId: { type: String, required: true },
    userName: { type: String, default: "" },
    moderatorName: { type: String, default: "" },
    reason: { type: String, default: "" },
    active: { type: Boolean, default: true },
    // roles taken away by a quarantine, restored on release
    roleIds: { type: [String], default: [] },
    // channels the member could see by name before quarantine
    viewIds: { type: [String], default: [] },
}, { timestamps: true });

caseSchema.index({ botId: 1, guildId: 1, userId: 1 });

const Case = mongoose.model("Case", caseSchema);

export default Case;
