// Importing modules
import mongoose from "mongoose";

// what a button or menu of a workspace message does when pressed
const messageActionSchema = new mongoose.Schema({
    botId: { type: String, required: true },
    guildId: { type: String, required: true },
    // random id carried by the button; cannot be guessed from what the button does
    key: { type: String, required: true, unique: true },
    // identical buttons share one record
    hash: { type: String, required: true },
    spec: { type: mongoose.Schema.Types.Mixed, required: true },
}, { timestamps: true, minimize: false });

messageActionSchema.index({ botId: 1, guildId: 1, hash: 1 }, { unique: true });

const MessageAction = mongoose.model("MessageAction", messageActionSchema);

export default MessageAction;
