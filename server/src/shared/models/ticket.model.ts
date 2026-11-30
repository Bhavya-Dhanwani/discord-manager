// Importing modules
import mongoose from "mongoose";

// a support ticket backed by a private channel
const ticketSchema = new mongoose.Schema({
    botId: { type: String, required: true },
    guildId: { type: String, required: true },
    number: { type: Number, required: true },
    channelId: { type: String, required: true },
    userId: { type: String, required: true },
    userName: { type: String, default: "" },
    type: { type: String, default: "General" },
    subject: { type: String, default: "" },
    status: { type: String, enum: ["open", "resolved", "closed"], default: "open" },
    rating: { type: Number, min: 1, max: 5 },
    closedByName: { type: String, default: "" },
    assigneeId: { type: String, default: "" },
    assigneeName: { type: String, default: "" },
    // the ticket's card in the staff alerts channel
    alertMessageId: { type: String, default: "" },
    // last message or hand over, used to close quiet tickets
    lastActivityAt: { type: Date },
    // when the auto close warning was posted
    warnedAt: { type: Date },
    // when the finished thread is to be removed
    deleteAt: { type: Date },
    threadDeleted: { type: Boolean, default: false },
    // staff the opener asked to be replaced; they cannot take the ticket again
    passedOver: { type: [String], default: [] },
    // everything that happened to the ticket, for its transcript
    events: { type: [{ at: { type: Date, default: Date.now }, text: String, _id: false }], default: [] },
    // the "needs another staff member" message in the alerts channel
    pingMessageId: { type: String, default: "" },
    nudgeMessageId: { type: String, default: "" },
    // the ticket's entry in the transcript channel
    archiveMessageId: { type: String, default: "" },
    // saved conversation, loaded only when asked for
    transcript: { type: String, default: "", select: false },
}, { timestamps: true });

ticketSchema.index({ botId: 1, guildId: 1, status: 1 });
ticketSchema.index({ botId: 1, channelId: 1 });

const Ticket = mongoose.model("Ticket", ticketSchema);

export default Ticket;
