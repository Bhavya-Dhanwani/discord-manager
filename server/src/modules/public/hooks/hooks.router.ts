// Importing modules
import express, { Request, Response } from "express";
import rateLimit from "express-rate-limit";
import { isValidObjectId } from "mongoose";
import Feed from "../../../shared/models/feed.model.js";
import botManager from "../../../bot/bot.manager.js";
import NotFound from "../../../shared/errors/NotFound.error.js";
import BadRequest from "../../../shared/errors/BadRequest.error.js";
import BotError from "../../../bot/core/errors.js";
import Ok from "../../../shared/responses/Ok.response.js";

// making the router
const router = express.Router();

const limiter = rateLimit({ windowMs: 60_000, limit: 30, standardHeaders: true, legacyHeaders: false });

/*
    @route POST /api/hooks/:feedId/:token
    @desc Lets an outside service post into the channel of an incoming connection
    @access Anyone holding the secret address
*/
router.post("/:feedId/:token", limiter, async (req: Request, res: Response) => {
    const id = String(req.params.feedId);
    const found = isValidObjectId(id) ? await Feed.findById(id).select("botId guildId") : null;
    const running = found ? botManager.get(found.botId) : undefined;
    const feed = found && running?.services ? await running.services.feeds.verify(id, String(req.params.token)) : null;
    if (!feed) throw new NotFound("Unknown webhook");
    const guild = running?.status === "online" ? running.client?.guilds.cache.get(feed.guildId) : undefined;
    if (!guild) throw new BadRequest("The bot is offline");
    await running!.services!.feeds.deliver(guild, feed.channelId, feed.name, req.body ?? {}).catch((error) => {
        throw error instanceof BotError ? new BadRequest(error.message) : error;
    });
    return Ok(res, "Delivered");
});

// exporting the router
export default router;
