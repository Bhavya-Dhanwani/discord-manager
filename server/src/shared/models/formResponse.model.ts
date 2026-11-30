// Importing modules
import mongoose from "mongoose";

// one member's answers to a form
const formResponseSchema = new mongoose.Schema({
    botId: { type: String, required: true },
    guildId: { type: String, required: true },
    formId: { type: String, required: true },
    userId: { type: String, required: true },
    userName: { type: String, required: true },
    answers: { type: [{ _id: false, label: String, value: String }], default: [] },
    status: { type: String, enum: ["sent", "waiting", "approved", "rejected"], default: "sent" },
    reviewer: { type: String, default: "" },
    reason: { type: String, default: "" },
    // the message in the results channel, which holds any uploaded pictures
    messageUrl: { type: String, default: "" },
    // when these answers were last put in a file, empty while they never were
    exportedAt: { type: Date, default: null },
    createdAt: { type: Date, default: Date.now },
});

formResponseSchema.index({ botId: 1, guildId: 1, formId: 1, createdAt: -1 });

const FormResponse = mongoose.model("FormResponse", formResponseSchema);

export { formResponseSchema };
export default FormResponse;
