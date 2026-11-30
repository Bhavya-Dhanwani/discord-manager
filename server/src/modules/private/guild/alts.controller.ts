// Importing modules
import { Request, Response } from "express";
import { Guild } from "discord.js";
import { isValidObjectId } from "mongoose";
import Ok from "../../../shared/responses/Ok.response.js";
import type { BotServices } from "../../../bot/core/services.js";

// class to handle the alt account page
class AltsController {
    private context(res: Response) {
        return { guild: res.locals.guild as Guild, services: res.locals.services as BotServices };
    }

    list = async (req: Request, res: Response) => {
        const { guild, services } = this.context(res);
        return Ok(res, "Accounts compared", await services.alts.overview(guild));
    };

    decide = async (req: Request, res: Response) => {
        const { guild, services } = this.context(res);
        await services.alts.decide(guild, req.body.first, req.body.second, req.body.status, "The dashboard");
        return Ok(res, req.body.status === "linked" ? "Marked as the same person" : "Marked as unrelated");
    };

    forget = async (req: Request, res: Response) => {
        const { guild, services } = this.context(res);
        const id = String(req.params.linkId);
        if (isValidObjectId(id)) await services.alts.forget(guild, id);
        return Ok(res, "Removed");
    };
}

export default AltsController;
