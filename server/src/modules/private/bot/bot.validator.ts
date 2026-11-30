// Importing modules
import z from "zod";

// bot tokens are three base64url parts; checking the shape keeps junk out of request headers
const addBotSchema = z.object({
    token: z.string().trim().regex(/^[\w-]+\.[\w-]+\.[\w-]+$/, "That does not look like a bot token").max(120),
});

// an empty address removes the bot's own log database
const logDatabaseSchema = z.object({ url: z.string().trim().max(600) });

export { addBotSchema, logDatabaseSchema };
