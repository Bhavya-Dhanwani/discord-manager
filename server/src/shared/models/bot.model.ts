// Importing modules
import mongoose from "mongoose";

// a Discord bot connected by a platform user
const botSchema = new mongoose.Schema({
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    clientId: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    avatar: { type: String, default: null },
    // encrypted, never selected unless asked for
    token: { type: String, required: true, select: false },
    enabled: { type: Boolean, default: true },
    // the bot's own database for its activity log: the encrypted address, and its host to show
    logDb: { type: String, default: "", select: false },
    logDbHost: { type: String, default: "" },
    // the same for the answers to its forms
    formsDb: { type: String, default: "", select: false },
    formsDbHost: { type: String, default: "" },
}, { timestamps: true });

const Bot = mongoose.model("Bot", botSchema);

export default Bot;
