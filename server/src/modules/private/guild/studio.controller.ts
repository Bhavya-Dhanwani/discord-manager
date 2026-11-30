// Importing modules
import { Request, Response } from "express";
import { Guild, PermissionFlagsBits, TextChannel } from "discord.js";
import { isValidObjectId } from "mongoose";
import Template from "../../../shared/models/template.model.js";
import Feed from "../../../shared/models/feed.model.js";
import Ok from "../../../shared/responses/Ok.response.js";
import Created from "../../../shared/responses/Created.response.js";
import NotFound from "../../../shared/errors/NotFound.error.js";
import BadRequest from "../../../shared/errors/BadRequest.error.js";
import Forbidden from "../../../shared/errors/Forbidden.error.js";
import logEvent from "../../../bot/core/log.service.js";
import type { BotServices } from "../../../bot/core/services.js";
import type { Access } from "../../../shared/constants/areas.constants.js";

const MAX_TEMPLATES = 50;

// class to handle the message workspace, webhooks and outside connections
class StudioController {
    private context(res: Response) {
        const guild = res.locals.guild as Guild;
        const services = res.locals.services as BotServices;
        return { guild, services, access: res.locals.access as Access, where: { botId: services.botId, guildId: guild.id } };
    }

    // without full access only channels everyone can see are reachable, so private ones stay private
    private open(res: Response, channelId: string) {
        const { guild, access } = this.context(res);
        if (access.full) return true;
        const channel = guild.channels.cache.get(channelId);
        return Boolean(channel?.permissionsFor(guild.roles.everyone)?.has(PermissionFlagsBits.ViewChannel));
    }

    private reach(res: Response, channelId: string) {
        if (!this.open(res, channelId)) throw new Forbidden("Private channels need full access");
        return channelId;
    }

    private guardPings(res: Response, pings: boolean) {
        if (pings && !this.context(res).access.full) throw new Forbidden("Pinging everyone or roles needs full access");
    }

    private log(res: Response, message: string) {
        const { guild, services } = this.context(res);
        return logEvent(services.botId, guild, "dashboard", message);
    }

    history = async (req: Request, res: Response) => {
        const { guild, services } = this.context(res);
        const messages = await services.studio.history(guild, this.reach(res, String(req.params.channelId)));
        return Ok(res, "Messages fetched", { messages });
    };

    post = async (req: Request, res: Response) => {
        const { guild, services } = this.context(res);
        const channelId = this.reach(res, String(req.params.channelId));
        this.guardPings(res, req.body.pings);
        await services.studio.post(guild, channelId, req.body.message, req.body.pings, req.body.as);
        await this.log(res, `Posted a message in <#${channelId}>.`);
        return Created(res, "Message posted");
    };

    edit = async (req: Request, res: Response) => {
        const { guild, services } = this.context(res);
        const channelId = this.reach(res, String(req.params.channelId));
        this.guardPings(res, req.body.pings);
        await services.studio.edit(guild, channelId, String(req.params.messageId), req.body.message, req.body.pings);
        await this.log(res, `Edited a message in <#${channelId}>.`);
        return Ok(res, "Message updated");
    };

    remove = async (req: Request, res: Response) => {
        const { guild, services } = this.context(res);
        const channelId = this.reach(res, String(req.params.channelId));
        await services.studio.remove(guild, channelId, String(req.params.messageId));
        await this.log(res, `Deleted a message in <#${channelId}>.`);
        return Ok(res, "Message deleted");
    };

    templates = async (req: Request, res: Response) => {
        const templates = await Template.find(this.context(res).where).sort({ name: 1 }).lean();
        return Ok(res, "Templates fetched", { templates });
    };

    // saving under an existing name replaces it
    saveTemplate = async (req: Request, res: Response) => {
        const { where } = this.context(res);
        const filter = { ...where, name: req.body.name };
        if (!(await Template.exists(filter)) && await Template.countDocuments(where) >= MAX_TEMPLATES) throw new BadRequest(`You can save up to ${MAX_TEMPLATES} messages`);
        await Template.updateOne(filter, { message: req.body.message }, { upsert: true });
        return Ok(res, "Saved");
    };

    deleteTemplate = async (req: Request, res: Response) => {
        const id = String(req.params.templateId);
        if (isValidObjectId(id)) await Template.deleteOne({ _id: id, ...this.context(res).where });
        return Ok(res, "Removed");
    };

    private async allWebhooks(res: Response) {
        const hooks = await this.context(res).guild.fetchWebhooks();
        return [...hooks.values()].filter((hook) => this.open(res, hook.channelId));
    }

    // the secret address is left out; it is only given on request
    webhooks = async (req: Request, res: Response) => {
        const { guild } = this.context(res);
        const webhooks = (await this.allWebhooks(res)).map((hook) => ({
            id: hook.id,
            name: hook.name,
            channelId: hook.channelId,
            channel: guild.channels.cache.get(hook.channelId)?.name ?? "unknown",
            avatarUrl: hook.avatarURL({ size: 64 }),
            creator: hook.owner && "username" in hook.owner ? hook.owner.username : "",
            hasUrl: Boolean(hook.token),
        }));
        return Ok(res, "Webhooks fetched", { webhooks });
    };

    createWebhook = async (req: Request, res: Response) => {
        const { guild } = this.context(res);
        const channel = guild.channels.cache.get(this.reach(res, req.body.channelId));
        if (!channel || !("createWebhook" in channel)) throw new BadRequest("That kind of channel cannot have webhooks");
        await (channel as TextChannel).createWebhook({ name: req.body.name, reason: "Created in the dashboard" });
        await this.log(res, `Created the webhook ${req.body.name} in #${channel.name}.`);
        return Created(res, "Webhook created");
    };

    private async webhook(req: Request, res: Response) {
        const hook = (await this.allWebhooks(res)).find((item) => item.id === String(req.params.webhookId));
        if (!hook) throw new NotFound("Webhook not found");
        return hook;
    }

    webhookUrl = async (req: Request, res: Response) => {
        const hook = await this.webhook(req, res);
        if (!hook.token) throw new BadRequest("Discord does not give out the address of this webhook");
        await this.log(res, `Showed the address of the webhook ${hook.name}.`);
        return Ok(res, "Address ready", { url: hook.url });
    };

    deleteWebhook = async (req: Request, res: Response) => {
        const hook = await this.webhook(req, res);
        await hook.delete("Removed in the dashboard");
        await this.log(res, `Deleted the webhook ${hook.name}.`);
        return Ok(res, "Webhook deleted");
    };

    feeds = async (req: Request, res: Response) => {
        const feeds = await Feed.find(this.context(res).where).select("-seen").sort({ name: 1 }).lean();
        return Ok(res, "Connections fetched", { feeds: feeds.filter((feed) => this.open(res, feed.channelId)) });
    };

    addFeed = async (req: Request, res: Response) => {
        const { guild, services } = this.context(res);
        this.reach(res, req.body.channelId);
        services.studio.channel(guild, req.body.channelId);
        const result = await services.feeds.add(guild, req.body);
        await this.log(res, `Added the connection ${req.body.name}.`);
        return Created(res, "Connected", result);
    };

    private async feed(req: Request, res: Response) {
        const id = String(req.params.feedId);
        const feed = isValidObjectId(id) ? await Feed.findOne({ _id: id, ...this.context(res).where }) : null;
        if (!feed || !this.open(res, feed.channelId)) throw new NotFound("Connection not found");
        return feed;
    }

    switchFeed = async (req: Request, res: Response) => {
        const feed = await this.feed(req, res);
        feed.enabled = req.body.enabled;
        await feed.save();
        return Ok(res, feed.enabled ? "Turned on" : "Turned off");
    };

    deleteFeed = async (req: Request, res: Response) => {
        const feed = await this.feed(req, res);
        await feed.deleteOne();
        await this.log(res, `Removed the connection ${feed.name}.`);
        return Ok(res, "Connection removed");
    };
}

export default StudioController;
