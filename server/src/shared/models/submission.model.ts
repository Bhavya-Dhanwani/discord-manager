// Importing modules
import mongoose from "mongoose";

// work or a promotion request waiting for review
const submissionSchema = new mongoose.Schema({
    botId: { type: String, required: true },
    guildId: { type: String, required: true },
    userId: { type: String, required: true },
    kind: { type: String, enum: ["work", "promotion", "review"], required: true },
    text: { type: String, default: "" },
    status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" },
}, { timestamps: true });

submissionSchema.index({ botId: 1, guildId: 1, userId: 1, status: 1 });

const Submission = mongoose.model("Submission", submissionSchema);

export default Submission;
