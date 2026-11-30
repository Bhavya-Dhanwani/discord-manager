// Importing modules
import { Request, Response } from "express";
import { Guild } from "discord.js";
import { isValidObjectId } from "mongoose";
import Image from "../../../shared/models/image.model.js";
import Ok from "../../../shared/responses/Ok.response.js";
import Created from "../../../shared/responses/Created.response.js";
import NotFound from "../../../shared/errors/NotFound.error.js";
import BadRequest from "../../../shared/errors/BadRequest.error.js";
import type { BotServices } from "../../../bot/core/services.js";

// pictures live in the database, so their number is limited
const MAX_IMAGES = 30;

// the first bytes of each accepted kind, so a file cannot pass as a picture by its name alone
const SIGNATURES: Record<string, string> = { "image/png": "89504e47", "image/jpeg": "ffd8ff", "image/gif": "47494638", "image/webp": "52494646" };

// class to handle the pictures a server uploaded for its panels, rules and forms
class ImagesController {
    private where(res: Response) {
        return { botId: (res.locals.services as BotServices).botId, guildId: (res.locals.guild as Guild).id };
    }

    list = async (_req: Request, res: Response) => {
        const found = await Image.find(this.where(res)).sort({ createdAt: -1 }).select("name size").lean();
        return Ok(res, "Pictures fetched", { images: found.map((item) => ({ id: String(item._id), name: item.name, size: item.size })), limit: MAX_IMAGES });
    };

    read = async (req: Request, res: Response) => {
        const id = String(req.params.imageId);
        const found = isValidObjectId(id) ? await Image.findOne({ _id: id, ...this.where(res) }) : null;
        if (!found) throw new NotFound("Picture not found");
        return Ok(res, "Picture fetched", { dataUrl: `data:${found.type};base64,${Buffer.from(found.data!).toString("base64")}` });
    };

    add = async (req: Request, res: Response) => {
        const { name, image } = req.body as { name: string; image: string };
        const type = image.slice(5, image.indexOf(";"));
        const data = Buffer.from(image.slice(image.indexOf(",") + 1), "base64");
        if (!SIGNATURES[type] || !data.toString("hex", 0, 4).startsWith(SIGNATURES[type])) throw new BadRequest("That file is not a PNG, JPG, GIF or WebP picture");
        const where = this.where(res);
        if (await Image.countDocuments(where) >= MAX_IMAGES) throw new BadRequest(`You can keep up to ${MAX_IMAGES} pictures. Delete one first.`);
        const made = await Image.create({ ...where, name, type, size: data.length, data });
        return Created(res, "Picture uploaded", { id: made.id });
    };

    remove = async (req: Request, res: Response) => {
        const id = String(req.params.imageId);
        const done = isValidObjectId(id) ? await Image.deleteOne({ _id: id, ...this.where(res) }) : null;
        if (!done?.deletedCount) throw new NotFound("Picture not found");
        return Ok(res, "Picture deleted");
    };
}

export default ImagesController;
