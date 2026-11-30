// Importing modules
import configStore from "../../../bot/core/config.store.js";
import syncViewers from "../../../bot/features/viewers.js";
import { Request, Response } from "express";
import { Guild } from "discord.js";
import Ok from "../../../shared/responses/Ok.response.js";
import Forbidden from "../../../shared/errors/Forbidden.error.js";
import type { BotServices } from "../../../bot/core/services.js";
import type { Access } from "../../../shared/constants/areas.constants.js";
import defaultChannels from "../../../bot/features/setup.cleanup.js";
import BadRequest from "../../../shared/errors/BadRequest.error.js";
import BotError from "../../../bot/core/errors.js";

// class to handle building a server from the dashboard
class SetupController {
    wick = async (_req: Request, res: Response) => {
        const services = res.locals.services as BotServices;
        return Ok(res, "Wick checked", await services.wick.status(res.locals.guild as Guild));
    };

    // these change who may act in the server, so a guest needs full access
    wickFix = async (req: Request, res: Response) => {
        if (!(res.locals.access as Access).full) throw new Forbidden("Changing the Wick setup needs full access");
        const services = res.locals.services as BotServices;
        await services.wick.fix(res.locals.guild as Guild, req.body.fix, "The dashboard").catch((error: Error) => {
            throw error instanceof BotError ? new BadRequest(error.message) : new BadRequest(`Discord refused the change: ${error.message}`);
        });
        return Ok(res, "Done");
    };

    // what "delete Discord's starting channels" would remove, so it can be shown before it happens
    defaults = async (_req: Request, res: Response) => {
        const channels = await defaultChannels((res.locals.services as BotServices).botId, res.locals.guild as Guild);
        return Ok(res, "Starting channels fetched", { names: channels.map((item) => item.name) });
    };

    // creating channels, roles and settings across the server needs full access
    run = async (req: Request, res: Response) => {
        if (!(res.locals.access as Access).full) throw new Forbidden("Server setup needs full access");
        const services = res.locals.services as BotServices;
        // the choices are remembered, so the next run builds the same server
        const guildId = (res.locals.guild as Guild).id;
        const { setup } = await configStore.get(services.botId, guildId);
        const { skip, names, startup, startupImage } = req.body;
        await configStore.update(services.botId, guildId, { setup: { ...setup, ...(skip && { skip }), ...(names && { names }), ...(startup !== undefined && { startup }), ...(startupImage !== undefined && { startupImage }) } });
        const created = await services.setup.run(res.locals.guild as Guild, req.body.packs, req.body.timezone);
        // the Owner role's bypass reaches the voice channels straight away
        await services.voice.syncBypass(res.locals.guild as Guild);
        await syncViewers(services.botId, res.locals.guild as Guild);
        return Ok(res, created.length ? `Added ${created.length} item(s)` : "Everything is already there", { created });
    };
}

export default SetupController;
