// Importing modules
import mongoose from "mongoose";

// pictures a server uploaded to use in its panels, rules and forms
const imageSchema = new mongoose.Schema({
    botId: { type: String, required: true },
    guildId: { type: String, required: true },
    name: { type: String, required: true },
    type: { type: String, required: true },
    size: { type: Number, required: true },
    data: { type: Buffer, required: true },
    createdAt: { type: Date, default: Date.now },
});

imageSchema.index({ botId: 1, guildId: 1, createdAt: -1 });

const Image = mongoose.model("Image", imageSchema);

export default Image;
