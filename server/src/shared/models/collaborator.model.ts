// Importing modules
import mongoose from "mongoose";

// someone invited to help manage a bot from the dashboard
const collaboratorSchema = new mongoose.Schema({
    botId: { type: String, required: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    // empty until the invite is accepted
    userId: { type: String, default: "" },
    full: { type: Boolean, default: false },
    areas: { type: mongoose.Schema.Types.Mixed, default: {} },
    guildIds: { type: [String], default: [] },
    // only a hash of the invite link is kept
    tokenHash: { type: String, default: "", select: false },
    expiresAt: { type: Date },
}, { timestamps: true, minimize: false });

collaboratorSchema.index({ botId: 1, email: 1 }, { unique: true });
collaboratorSchema.index({ userId: 1 });
collaboratorSchema.index({ tokenHash: 1 });

const Collaborator = mongoose.model("Collaborator", collaboratorSchema);

export default Collaborator;
