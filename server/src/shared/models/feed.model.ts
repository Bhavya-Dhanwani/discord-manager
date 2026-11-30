// Importing modules
import mongoose from "mongoose";

// an outside source that posts into a channel: a YouTube channel, a news feed or an incoming webhook
const feedSchema = new mongoose.Schema({
    botId: { type: String, required: true },
    guildId: { type: String, required: true },
    kind: { type: String, enum: ["youtube", "rss", "incoming"], required: true },
    name: { type: String, required: true },
    url: { type: String, default: "" },
    channelId: { type: String, required: true },
    template: { type: String, default: "**{name}** posted something new: {title}\n{link}" },
    enabled: { type: Boolean, default: true },
    // ids already seen, so nothing is announced twice
    seen: { type: [String], default: [] },
    checkedAt: { type: Date },
    error: { type: String, default: "" },
    // only a hash of an incoming webhook's secret is kept
    tokenHash: { type: String, default: "", select: false },
}, { timestamps: true });

feedSchema.index({ botId: 1, guildId: 1 });

const Feed = mongoose.model("Feed", feedSchema);

export default Feed;
