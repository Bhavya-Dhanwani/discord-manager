// Importing modules
import z from "zod";

const id = z.string().regex(/^\d{17,20}$/, "Invalid Discord id");

// an uploaded file as a data URL, limited by type and decoded size
const upload = (types: string, maxKb: number) => z.string()
    .regex(new RegExp(`^data:(${types});base64,[A-Za-z0-9+/]+=*$`), "That file type is not supported")
    .refine((value) => (value.length - value.indexOf(",") - 1) * 0.75 <= maxKb * 1024, `The file must be under ${maxKb} KB`);

const image = (maxKb: number) => upload("image\\/(png|jpeg|gif|webp)", maxKb);

// a picture kept for panels, rules and forms
const pictureSchema = z.object({ name: z.string().trim().min(1).max(60), image: image(2048) });

const serverSchema = z.object({
    name: z.string().trim().min(2).max(100).optional(),
    description: z.string().trim().max(120).optional(),
    // null removes the picture
    icon: image(2048).nullable().optional(),
    banner: image(2048).nullable().optional(),
    verificationLevel: z.number().int().min(0).max(4).optional(),
    systemChannelId: id.nullable().optional(),
    afkChannelId: id.nullable().optional(),
});

const emojiSchema = z.object({
    name: z.string().trim().regex(/^\w{2,32}$/, "Use 2 to 32 letters, numbers or _"),
    image: image(256),
});

const emojiNameSchema = emojiSchema.pick({ name: true });

const stickerSchema = z.object({
    name: z.string().trim().min(2).max(30),
    // the emoji Discord suggests the sticker for
    tag: z.string().trim().min(1).max(30),
    image: upload("image\\/(png|apng|gif)", 512),
});

const soundSchema = z.object({
    name: z.string().trim().min(2).max(32),
    file: upload("audio\\/(mpeg|mp3|ogg)", 512),
});

const emojiImportSchema = z.object({ codes: z.string().trim().min(1).max(4000) });

export { pictureSchema, emojiImportSchema, serverSchema, emojiSchema, emojiNameSchema, stickerSchema, soundSchema };
