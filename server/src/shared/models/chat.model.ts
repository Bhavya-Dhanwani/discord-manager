// Importing modules
import mongoose from "mongoose";

// a private chat thread made by the bot; what is said in it is never stored
const chatSchema = new mongoose.Schema({
    botId: { type: String, required: true },
    guildId: { type: String, required: true },
    threadId: { type: String, required: true },
    // who started it, then who it was started with: either may manage it while they are in it
    founderIds: { type: [String], required: true },
    open: { type: Boolean, default: true },
    createdAt: { type: Date, default: Date.now },
});

chatSchema.index({ botId: 1, guildId: 1, threadId: 1 }, { unique: true });
chatSchema.index({ botId: 1, guildId: 1, founderIds: 1 });

const Chat = mongoose.model("Chat", chatSchema);

export default Chat;
