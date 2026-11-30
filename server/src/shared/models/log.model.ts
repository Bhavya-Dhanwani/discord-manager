// Importing modules
import mongoose from "mongoose";

// activity feed shown in the dashboard, kept for 90 days
const logSchema = new mongoose.Schema({
    botId: { type: String, required: true },
    guildId: { type: String, required: true },
    category: { type: String, required: true },
    message: { type: String, required: true },
    createdAt: { type: Date, default: Date.now, index: { expires: 90 * 24 * 60 * 60 } },
});

logSchema.index({ botId: 1, guildId: 1, createdAt: -1 });

const Log = mongoose.model("Log", logSchema);

export { logSchema };
export default Log;
