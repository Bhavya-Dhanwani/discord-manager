// Importing modules
import { AttachmentBuilder } from "discord.js";
import Image from "../models/image.model.js";

export interface Picture {
    url: string;
    files: AttachmentBuilder[];
}

/**
 * Turns a chosen picture into something a message can show: a web link as it is, or an uploaded
 * picture attached to the message under `name`. Nothing for an empty or deleted choice.
 */
async function picture(botId: string, guildId: string, chosen: string, name: string): Promise<Picture | null> {
    if (!chosen) return null;
    if (!chosen.startsWith("img:")) return { url: chosen, files: [] };
    // only this server's own pictures
    const found = await Image.findOne({ _id: chosen.slice(4), botId, guildId });
    if (!found) return null;
    const file = `${name}.${found.type.split("/")[1]}`;
    return { url: `attachment://${file}`, files: [new AttachmentBuilder(Buffer.from(found.data!), { name: file })] };
}

export default picture;
