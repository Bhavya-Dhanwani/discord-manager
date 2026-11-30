// Importing modules
import { Request, Response } from "express";
import { Guild } from "discord.js";
import Ok from "../../../shared/responses/Ok.response.js";
import Created from "../../../shared/responses/Created.response.js";
import NotFound from "../../../shared/errors/NotFound.error.js";
import logEvent from "../../../bot/core/log.service.js";
import type { BotServices } from "../../../bot/core/services.js";
import { importEmojis } from "../../../bot/features/server.emojis.js";

// the bytes of a data URL
const bytes = (dataUrl: string) => Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64");

// class to handle a server's look and its uploaded assets
class AssetsController {
    private guild(res: Response) {
        return res.locals.guild as Guild;
    }

    private log(res: Response, message: string) {
        return logEvent((res.locals.services as BotServices).botId, this.guild(res), "dashboard", message);
    }

    // server settings together with every emoji, sticker and soundboard sound
    overview = async (req: Request, res: Response) => {
        const guild = this.guild(res);
        const [emojis, stickers, sounds] = await Promise.all([
            guild.emojis.fetch().catch(() => guild.emojis.cache),
            guild.stickers.fetch().catch(() => guild.stickers.cache),
            guild.soundboardSounds.fetch().catch(() => guild.soundboardSounds.cache),
        ]);
        return Ok(res, "Server assets fetched", {
            server: {
                name: guild.name,
                description: guild.description ?? "",
                iconUrl: guild.iconURL({ size: 256 }),
                bannerUrl: guild.bannerURL({ size: 512 }),
                verificationLevel: guild.verificationLevel,
                systemChannelId: guild.systemChannelId,
                afkChannelId: guild.afkChannelId,
                boostLevel: guild.premiumTier,
                features: guild.features,
            },
            emojis: [...emojis.values()].map((emoji) => ({ id: emoji.id, name: emoji.name, url: emoji.imageURL({ size: 64 }), animated: emoji.animated })),
            stickers: [...stickers.values()].map((sticker) => ({ id: sticker.id, name: sticker.name, url: sticker.url })),
            sounds: [...sounds.values()].map((sound) => ({ id: sound.soundId, name: sound.name, url: sound.url })),
        });
    };

    updateServer = async (req: Request, res: Response) => {
        const { systemChannelId, afkChannelId, icon, banner, ...rest } = req.body;
        await this.guild(res).edit({
            ...rest,
            ...(icon !== undefined && { icon: icon && bytes(icon) }),
            ...(banner !== undefined && { banner: banner && bytes(banner) }),
            ...(systemChannelId !== undefined && { systemChannel: systemChannelId }),
            ...(afkChannelId !== undefined && { afkChannel: afkChannelId }),
        });
        await this.log(res, "Changed the server settings.");
        return Ok(res, "Server saved");
    };

    // copies emojis from their codes, for example from another server you help run
    importEmojis = async (req: Request, res: Response) => {
        const { added, skipped } = await importEmojis(res.locals.guild as Guild, req.body.codes);
        return Ok(res, `Added ${added.length}, skipped ${skipped.length}`, { added, skipped });
    };

    createEmoji = async (req: Request, res: Response) => {
        const emoji = await this.guild(res).emojis.create({ name: req.body.name, attachment: bytes(req.body.image) });
        await this.log(res, `Added the emoji ${emoji.name}.`);
        return Created(res, "Emoji added");
    };

    renameEmoji = async (req: Request, res: Response) => {
        // asking Discord, since the bot is not told when assets change
        const emoji = (await this.guild(res).emojis.fetch()).get(String(req.params.assetId));
        if (!emoji) throw new NotFound("Emoji not found");
        await emoji.edit({ name: req.body.name });
        await this.log(res, `Renamed an emoji to ${req.body.name}.`);
        return Ok(res, "Emoji renamed");
    };

    deleteEmoji = async (req: Request, res: Response) => {
        // asking Discord, since the bot is not told when assets change
        const emoji = (await this.guild(res).emojis.fetch()).get(String(req.params.assetId));
        if (!emoji) throw new NotFound("Emoji not found");
        await emoji.delete();
        await this.log(res, `Deleted the emoji ${emoji.name}.`);
        return Ok(res, "Emoji deleted");
    };

    createSticker = async (req: Request, res: Response) => {
        const { name, tag, image } = req.body;
        const extension = image.startsWith("data:image/gif") ? "gif" : "png";
        await this.guild(res).stickers.create({ name, tags: tag, file: { attachment: bytes(image), name: `sticker.${extension}` } });
        await this.log(res, `Added the sticker ${name}.`);
        return Created(res, "Sticker added");
    };

    deleteSticker = async (req: Request, res: Response) => {
        // asking Discord, since the bot is not told when assets change
        const sticker = (await this.guild(res).stickers.fetch()).get(String(req.params.assetId));
        if (!sticker) throw new NotFound("Sticker not found");
        await sticker.delete();
        await this.log(res, `Deleted the sticker ${sticker.name}.`);
        return Ok(res, "Sticker deleted");
    };

    createSound = async (req: Request, res: Response) => {
        const { name, file } = req.body;
        const contentType = file.startsWith("data:audio/ogg") ? "audio/ogg" : "audio/mpeg";
        await this.guild(res).soundboardSounds.create({ name, file: bytes(file), contentType });
        await this.log(res, `Added the sound ${name}.`);
        return Created(res, "Sound added");
    };

    deleteSound = async (req: Request, res: Response) => {
        // asking Discord, since the bot is not told when assets change
        const sound = (await this.guild(res).soundboardSounds.fetch()).get(String(req.params.assetId));
        if (!sound) throw new NotFound("Sound not found");
        await sound.delete();
        await this.log(res, `Deleted the sound ${sound.name}.`);
        return Ok(res, "Sound deleted");
    };
}

export default AssetsController;
