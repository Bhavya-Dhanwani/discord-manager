// Importing modules
import { Request, Response, NextFunction } from "express";
import { isValidObjectId } from "mongoose";
import Bot from "../models/bot.model.js";
import Collaborator from "../models/collaborator.model.js";
import NotFound from "../errors/NotFound.error.js";
import BadRequest from "../errors/BadRequest.error.js";
import Forbidden from "../errors/Forbidden.error.js";
import botManager from "../../bot/bot.manager.js";
import { Access, allows, Area } from "../constants/areas.constants.js";
import type { AuthenticatedRequest } from "../../modules/public/auth/auth.types.js";

// loads the bot only for its owner or an invited person; to anyone else it looks like it does not exist
async function botAccess(req: Request, res: Response, next: NextFunction) {
    const botId = String(req.params.botId);
    const userId = (req as AuthenticatedRequest).user?.userId;
    const bot = userId && isValidObjectId(botId) ? await Bot.findById(botId) : null;
    if (!bot) throw new NotFound("Bot not found");

    let access: Access = { owner: true, full: true, areas: {}, guildIds: [] };
    if (String(bot.ownerId) !== userId) {
        // read on every request, so removing someone takes effect at once
        const shared = await Collaborator.findOne({ botId, userId }).lean();
        if (!shared) throw new NotFound("Bot not found");
        access = { owner: false, full: shared.full, areas: shared.areas ?? {}, guildIds: shared.full ? [] : shared.guildIds };
    }
    res.locals.bot = bot;
    res.locals.access = access;
    next();
}

function ownerOnly(req: Request, res: Response, next: NextFunction) {
    if (!(res.locals.access as Access).owner) throw new Forbidden("Only the bot's owner can do this");
    next();
}

// reading needs view access to one of the areas; anything else needs manage access to all of them
const permit = (...areas: Area[]) => (req: Request, res: Response, next: NextFunction) => {
    const access = res.locals.access as Access;
    const allowed = req.method === "GET"
        ? areas.some((area) => allows(access, area, "view"))
        : areas.every((area) => allows(access, area, "manage"));
    if (!allowed) throw new Forbidden("You do not have access to this part of the dashboard");
    next();
};

// resolves the server through the bot's own connection, so ids from other bots cannot be reached
function guildAccess(req: Request, res: Response, next: NextFunction) {
    const { guildIds } = res.locals.access as Access;
    const guildId = String(req.params.guildId);
    if (guildIds.length && !guildIds.includes(guildId)) throw new NotFound("Server not found");
    const running = botManager.get(res.locals.bot.id);
    if (running?.status !== "online" || !running.client) throw new BadRequest("Start the bot first");
    const guild = running.client.guilds.cache.get(guildId);
    if (!guild) throw new NotFound("Server not found");
    res.locals.guild = guild;
    res.locals.services = running.services;
    next();
}

export { botAccess, guildAccess, ownerOnly, permit };
