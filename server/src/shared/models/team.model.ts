// Importing modules
import mongoose from "mongoose";

// a squad of members; the leader is also listed in memberIds
const teamSchema = new mongoose.Schema({
    botId: { type: String, required: true },
    guildId: { type: String, required: true },
    name: { type: String, required: true },
    key: { type: String, required: true },
    description: { type: String, default: "" },
    leaderId: { type: String, required: true },
    memberIds: { type: [String], required: true },
    recruiting: { type: Boolean, default: true },
    threadId: { type: String, default: "" },
    // open invitations and join requests; a button only works while its entry is here
    invitedIds: { type: [String], default: [] },
    requestedIds: { type: [String], default: [] },
});

teamSchema.index({ botId: 1, guildId: 1, key: 1 }, { unique: true });
// the database itself guarantees nobody is in two teams of one server
teamSchema.index({ botId: 1, guildId: 1, memberIds: 1 }, { unique: true });

const Team = mongoose.model("Team", teamSchema);

export default Team;
