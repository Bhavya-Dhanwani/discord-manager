// Importing modules
import { Response, Request } from "express";
import { PermissionFlagsBits } from "discord.js";
import Bot from "../../../shared/models/bot.model.js";
import GuildConfigModel from "../../../shared/models/guildConfig.model.js";
import Case from "../../../shared/models/case.model.js";
import Member from "../../../shared/models/member.model.js";
import Ticket from "../../../shared/models/ticket.model.js";
import TempRoom from "../../../shared/models/tempRoom.model.js";
import Log from "../../../shared/models/log.model.js";
import Staff from "../../../shared/models/staff.model.js";
import Submission from "../../../shared/models/submission.model.js";
import Team from "../../../shared/models/team.model.js";
import Collaborator from "../../../shared/models/collaborator.model.js";
import AltLink from "../../../shared/models/altLink.model.js";
import Template from "../../../shared/models/template.model.js";
import Feed from "../../../shared/models/feed.model.js";
import MessageAction from "../../../shared/models/messageAction.model.js";
import type { Access } from "../../../shared/constants/areas.constants.js";
import { encrypt } from "../../../shared/utils/crypto.util.js";
import BadRequest from "../../../shared/errors/BadRequest.error.js";
import Conflict from "../../../shared/errors/Conflict.error.js";
import Ok from "../../../shared/responses/Ok.response.js";
import Created from "../../../shared/responses/Created.response.js";
import botManager from "../../../bot/bot.manager.js";
import configStore from "../../../bot/core/config.store.js";
import type { AuthenticatedRequest } from "../../public/auth/auth.types.js";
import { connect, forget, formsFor, move } from "../../../shared/dao/database.store.js";
import { isPlatformOwner } from "../../../shared/utils/platformOwner.util.js";
import { isAtlasAddress, mongoHosts } from "../../../shared/utils/mongoAddress.util.js";
import Image from "../../../shared/models/image.model.js";
import FormResponse from "../../../shared/models/formResponse.model.js";
import type { DataKind } from "../../../shared/dao/database.store.js";
import Chat from "../../../shared/models/chat.model.js";

const MAX_BOTS = 5;

// the invite link asks for Administrator so every management feature works; the explicit list
// beside it keeps the bot working if a server owner removes Administrator
const INVITE_PERMISSIONS = [
    "Administrator", "ManageGuild", "ManageGuildExpressions", "CreateGuildExpressions", "ManageThreads",
    "CreatePrivateThreads", "SendMessagesInThreads", "ManageNicknames", "ManageEvents",
    "ViewChannel", "SendMessages", "ReadMessageHistory", "ManageMessages", "EmbedLinks", "AttachFiles",
    "ManageChannels", "ManageRoles", "ManageWebhooks", "KickMembers", "BanMembers", "ModerateMembers",
    "ViewAuditLog", "Connect", "Speak", "MuteMembers", "DeafenMembers", "MoveMembers", "SetVoiceChannelStatus", "MentionEveryone",
].reduce((total, name) => total | PermissionFlagsBits[name as keyof typeof PermissionFlagsBits], 0n);

// class to handle the bots a user has connected
class BotController {
    // what the dashboard may know about a bot; the token never leaves the server
    private describe(bot: InstanceType<typeof Bot>, owner = true, unexportedAnswers = 0) {
        const running = botManager.get(bot.id);
        return {
            id: bot.id,
            name: bot.name,
            avatarUrl: bot.avatar ? `https://cdn.discordapp.com/avatars/${bot.clientId}/${bot.avatar}.png?size=128` : null,
            status: running?.status ?? "offline",
            error: running?.error,
            owner,
            logDatabase: owner ? bot.logDbHost : "",
            formsDatabase: owner ? bot.formsDbHost : "",
            // removing the bot deletes these, so the dashboard warns first
            unexportedAnswers,
            inviteUrl: owner ? `https://discord.com/oauth2/authorize?client_id=${bot.clientId}&scope=bot+applications.commands&permissions=${INVITE_PERMISSIONS}` : "",
        };
    }

    // list the signed-in user's bots
    list = async (req: AuthenticatedRequest, res: Response) => {
        const userId = req.user!.userId!;
        const shared = await Collaborator.find({ userId }).distinct("botId");
        const bots = await Bot.find({ $or: [{ ownerId: userId }, { _id: { $in: shared } }] });
        // only answers kept here are lost with a bot; those in its own database stay
        const counts = await FormResponse.aggregate<{ _id: string; count: number }>([
            { $match: { botId: { $in: bots.map((bot) => bot.id) }, exportedAt: null } },
            { $group: { _id: "$botId", count: { $sum: 1 } } },
        ]);
        const unexported = new Map(counts.map((item) => [item._id, item.count]));
        return Ok(res, "Bots fetched", { bots: bots.map((bot) => this.describe(bot, String(bot.ownerId) === userId, unexported.get(bot.id))) });
    };

    // verify a token with Discord, store it encrypted and start the bot
    add = async (req: AuthenticatedRequest, res: Response) => {
        const { token } = req.body as { token: string };
        const response = await fetch("https://discord.com/api/v10/users/@me", {
            headers: { Authorization: `Bot ${token}` },
            signal: AbortSignal.timeout(10_000),
        });
        if (!response.ok) throw new BadRequest("Discord did not accept this token");
        const profile = await response.json() as { id: string; username: string; avatar: string | null; bot?: boolean };
        if (!profile.bot) throw new BadRequest("This is not a bot token");

        const ownerId = req.user!.userId;
        let bot = await Bot.findOne({ clientId: profile.id });
        if (bot && String(bot.ownerId) !== ownerId) throw new Conflict("This bot is connected to another account");
        if (!bot && await Bot.countDocuments({ ownerId }) >= MAX_BOTS) throw new BadRequest(`You can connect up to ${MAX_BOTS} bots`);

        bot ??= new Bot({ ownerId, clientId: profile.id });
        bot.set({ name: profile.username, avatar: profile.avatar, token: encrypt(token), enabled: true });
        await bot.save();
        await botManager.start(bot.id);

        return Created(res, "Bot connected", { bot: this.describe(bot) });
    };

    // switch a bot on or off
    power = (enabled: boolean) => async (req: Request, res: Response) => {
        const bot = res.locals.bot;
        bot.enabled = enabled;
        await bot.save();
        await (enabled ? botManager.start(bot.id) : botManager.stop(bot.id));
        return Ok(res, enabled ? "Bot started" : "Bot stopped", { bot: this.describe(bot) });
    };

    // disconnect a bot and erase everything stored for it
    remove = async (req: Request, res: Response) => {
        const botId: string = res.locals.bot.id;
        await botManager.stop(botId);
        await Promise.all([GuildConfigModel, Case, Member, Ticket, TempRoom, Log, Staff, Submission, Team, Collaborator, AltLink, Template, Feed, MessageAction, Image, FormResponse, Chat]
            .map((model) => (model as typeof Log).deleteMany({ botId })));
        configStore.forget(botId);
        // entries in the bot's own database belong to its owner and stay there
        await forget(botId);
        await res.locals.bot.deleteOne();
        return Ok(res, "Bot removed");
    };

    private async moveAnswers(botId: string, url: string) {
        const before = await formsFor(botId).catch(() => null);
        if (!before) return " The old database could not be reached, so answers in it were not moved.";
        const target = url ? await connect("forms", url) : null;
        try {
            return await move(botId, before, target?.model ?? FormResponse) ? " Form answers moved with it." : "";
        } catch {
            throw new BadRequest("Not all form answers could be moved, so the old address stays. Save again to finish moving them.");
        } finally {
            await target?.close();
        }
    }

    // keeps a bot's log or form answers in the owner's own database; an empty address goes back
    database = (kind: DataKind) => async (req: Request, res: Response) => {
        const bot = res.locals.bot;
        const { url } = req.body as { url: string };
        if (url) {
            if (!mongoHosts(url)) throw new BadRequest("That is not a MongoDB address");
            if (!isAtlasAddress(url) && !await isPlatformOwner((req as AuthenticatedRequest).user?.userId)) {
                throw new BadRequest("Use a MongoDB Atlas address: mongodb+srv://…mongodb.net");
            }
            // the driver's own message may quote the address, so it is not passed on
            await connect(kind, url).then((found) => found.close()).catch(() => {
                throw new BadRequest("Could not connect. Check the user, password and that this server's IP may connect.");
            });
        }
        const [field, host] = kind === "logs" ? ["logDb", "logDbHost"] as const : ["formsDb", "formsDbHost"] as const;
        // form answers move to the new place first, so reviewing and exporting keep working
        const note = kind === "forms" ? await this.moveAnswers(bot.id, url) : "";
        bot.set({ [field]: url ? encrypt(url) : "", [host]: url ? mongoHosts(url)!.hosts[0] : "" });
        await bot.save();
        await forget(bot.id, kind);
        const what = kind === "logs" ? "log entries" : "form answers";
        return Ok(res, `${url ? `Saved. New ${what} go there.` : `New ${what} are stored here again.`}${note}`, { bot: this.describe(bot) });
    };

    // servers the bot is in
    guilds = async (req: Request, res: Response) => {
        const client = botManager.get(res.locals.bot.id)?.client;
        const { guildIds } = res.locals.access as Access;
        const guilds = client?.guilds.cache.filter((guild) => !guildIds.length || guildIds.includes(guild.id)).map((guild) => ({
            id: guild.id,
            name: guild.name,
            iconUrl: guild.iconURL({ size: 128 }),
            memberCount: guild.memberCount,
        })) ?? [];
        return Ok(res, "Servers fetched", { guilds });
    };
}

export default BotController;
