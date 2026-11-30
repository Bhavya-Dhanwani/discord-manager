// Importing modules
import mongoose from "mongoose";

// activity and XP of one member
const memberSchema = new mongoose.Schema({
    botId: { type: String, required: true },
    guildId: { type: String, required: true },
    userId: { type: String, required: true },
    name: { type: String, default: "" },
    xp: { type: Number, default: 0 },
    messages: { type: Number, default: 0 },
    voiceMinutes: { type: Number, default: 0 },
    points: { type: Number, default: 0 },
    // daily reward: the last UTC day claimed and how many days in a row
    dailyDay: { type: String, default: "" },
    streak: { type: Number, default: 0 },
    color: { type: String, default: "" },
    // what the member told about themselves, and the card posted for it
    profile: { type: [{ label: String, value: String, _id: false }], default: [] },
    profileChannelId: { type: String, default: "" },
    profileMessageId: { type: String, default: "" },
    // when their profile was first made; the banner is kept on the card message in Discord
    profileAt: { type: Date, default: null },
    tags: { type: [String], default: [] },
    bannerName: { type: String, default: "" },
    // privacy choices made by the member
    xpOff: { type: Boolean, default: false },
    hideBoard: { type: Boolean, default: false },
    hideProfile: { type: Boolean, default: false },
    quietLevelUps: { type: Boolean, default: false },
    // availability flags
    ticketsAway: { type: Boolean, default: false },
    lookingForTeam: { type: Boolean, default: false },
});

memberSchema.index({ botId: 1, guildId: 1, userId: 1 }, { unique: true });
memberSchema.index({ botId: 1, guildId: 1, xp: -1 });

const Member = mongoose.model("Member", memberSchema);

export default Member;
