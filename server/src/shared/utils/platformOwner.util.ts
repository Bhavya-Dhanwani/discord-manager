// Importing modules
import { isValidObjectId } from "mongoose";
import Bot from "../models/bot.model.js";
import User from "../models/user.model.js";
import env from "../config/env.config.js";

// compared exactly: accounts are unique by exact email, so another spelling is another person
const owners = () => env.OWNER_EMAILS.split(",").map((email) => email.trim()).filter(Boolean);

// whether this account belongs to the person running the platform
async function isPlatformOwner(userId: unknown) {
    if (!isValidObjectId(userId) || !owners().length) return false;
    return Boolean(await User.exists({ _id: userId, email: { $in: owners() } }));
}

// music and recording cost memory, so they only run on the platform owner's own bots
async function botMayUseAudio(botId: string) {
    if (!isValidObjectId(botId)) return false;
    const bot = await Bot.findById(botId).select("ownerId").lean();
    return Boolean(bot) && isPlatformOwner(bot!.ownerId);
}

export { isPlatformOwner, botMayUseAudio };
