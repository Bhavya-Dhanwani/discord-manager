// Importing modules
import express from "express";
import rateLimit from "express-rate-limit";
import BotController from "./bot.controller.js";
import { addBotSchema, logDatabaseSchema } from "./bot.validator.js";
import authMiddleware from "../../../shared/middlewares/auth.middleware.js";
import validateBody from "../../../shared/middlewares/body.middleware.js";
import { botAccess, ownerOnly } from "../../../shared/middlewares/access.middleware.js";
import SharingController from "./sharing.controller.js";
import { acceptSchema, accessSchema, inviteSchema } from "./sharing.validator.js";
import guildRouter from "../guild/guild.router.js";

// making the router
const router = express.Router();
const botController = new BotController();
const sharing = new SharingController();

// connecting and restarting bots talks to Discord, so it is limited
const connectLimiter = rateLimit({ windowMs: 10 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false });

// every route below needs a signed-in user
router.use(authMiddleware);

/*
    @route GET /api/bots · POST /api/bots
    @desc List or connect bots
    @access Private
*/
router.get("/", botController.list);
router.post("/", connectLimiter, validateBody(addBotSchema), botController.add);

/*
    @route POST /api/bots/invites/accept
    @desc Take up an invite to someone else's bot
    @access Private, the invited email only
*/
router.post("/invites/accept", connectLimiter, validateBody(acceptSchema), sharing.accept);

/*
    @route /api/bots/:botId
    @desc Manage one bot; invited people only reach the server pages they were given
    @access Owner, or invited
*/
router.post("/:botId/start", connectLimiter, botAccess, ownerOnly, botController.power(true));
router.post("/:botId/stop", connectLimiter, botAccess, ownerOnly, botController.power(false));
router.delete("/:botId", botAccess, ownerOnly, botController.remove);
router.put("/:botId/log-database", connectLimiter, botAccess, ownerOnly, validateBody(logDatabaseSchema), botController.database("logs"));
router.put("/:botId/forms-database", connectLimiter, botAccess, ownerOnly, validateBody(logDatabaseSchema), botController.database("forms"));
router.get("/:botId/guilds", botAccess, botController.guilds);
router.get("/:botId/access", botAccess, ownerOnly, sharing.list);
router.post("/:botId/access", botAccess, ownerOnly, validateBody(inviteSchema), sharing.add);
router.patch("/:botId/access/:personId", botAccess, ownerOnly, validateBody(accessSchema), sharing.update);
router.post("/:botId/access/:personId/link", botAccess, ownerOnly, sharing.renew);
router.delete("/:botId/access/:personId", botAccess, ownerOnly, sharing.remove);
router.use("/:botId/guilds/:guildId", botAccess, guildRouter);

// exporting the router
export default router;
