// Importing modules
import mongoose from "mongoose";

// a member of the staff team
const staffSchema = new mongoose.Schema({
    botId: { type: String, required: true },
    guildId: { type: String, required: true },
    userId: { type: String, required: true },
    name: { type: String, default: "" },
    department: { type: String, required: true },
    rank: { type: Number, default: 0 },
    points: { type: Number, default: 0 },
    strikes: { type: [{ reason: String, by: String, at: { type: Date, default: Date.now } }], default: [] },
});

staffSchema.index({ botId: 1, guildId: 1, userId: 1 }, { unique: true });

const Staff = mongoose.model("Staff", staffSchema);

export default Staff;
