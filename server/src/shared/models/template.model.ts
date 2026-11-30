// Importing modules
import mongoose from "mongoose";

// a message designed in the workspace and kept for reuse
const templateSchema = new mongoose.Schema({
    botId: { type: String, required: true },
    guildId: { type: String, required: true },
    name: { type: String, required: true },
    message: { type: mongoose.Schema.Types.Mixed, required: true },
}, { timestamps: true, minimize: false });

templateSchema.index({ botId: 1, guildId: 1, name: 1 }, { unique: true });

const Template = mongoose.model("Template", templateSchema);

export default Template;
