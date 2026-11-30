// Importing modules
import { Request, Response } from "express";
import { Guild } from "discord.js";
import Ok from "../../../shared/responses/Ok.response.js";
import BadRequest from "../../../shared/errors/BadRequest.error.js";
import type { BotServices } from "../../../bot/core/services.js";

// class to handle member profiles
class ProfilesController {
    private context(res: Response) {
        return { guild: res.locals.guild as Guild, services: res.locals.services as BotServices };
    }

    list = async (req: Request, res: Response) => {
        const { guild, services } = this.context(res);
        return Ok(res, "Profiles fetched", { profiles: await services.intros.list(guild.id) });
    };

    remove = async (req: Request, res: Response) => {
        const { guild, services } = this.context(res);
        await services.intros.remove(guild, String(req.params.userId));
        return Ok(res, "Profile removed");
    };

    panel = async (req: Request, res: Response) => {
        const { guild, services } = this.context(res);
        const channel = guild.channels.cache.get(req.body.channelId);
        if (!channel?.isTextBased()) throw new BadRequest("Pick a text channel");
        await services.intros.sendPanel(channel);
        return Ok(res, "Profile button posted");
    };
}

export default ProfilesController;
