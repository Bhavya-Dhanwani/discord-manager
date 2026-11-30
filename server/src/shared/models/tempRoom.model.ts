// Importing modules
import mongoose from "mongoose";

// a temporary voice room and who owns it
const tempRoomSchema = new mongoose.Schema({
    botId: { type: String, required: true },
    guildId: { type: String, required: true },
    channelId: { type: String, required: true, unique: true },
    ownerId: { type: String, required: true },
    // only trusted people and bypass holders may join a locked room
    locked: { type: Boolean, default: false },
});

const TempRoom = mongoose.model("TempRoom", tempRoomSchema);

export default TempRoom;
