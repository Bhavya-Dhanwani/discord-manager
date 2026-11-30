// Importing modules
import z from "zod";
import { PermissionFlagsBits } from "discord.js";
import { MOD_ACTIONS } from "../../../bot/features/moderation.service.js";

const id = z.string().regex(/^\d{17,20}$/, "Invalid Discord id");
const name = z.string().trim().min(1).max(100);
const permissionName = z.enum(Object.keys(PermissionFlagsBits) as [keyof typeof PermissionFlagsBits, ...(keyof typeof PermissionFlagsBits)[]]);

// only the sections present are replaced; each is fully validated by guildConfig.schema
const configSchema = z.record(z.string(), z.unknown());

const roleSchema = z.object({
    name,
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#000000"),
    hoist: z.boolean().default(false),
    mentionable: z.boolean().default(false),
    permissions: z.array(permissionName).default([]),
});

const channelSchema = z.object({
    name,
    type: z.enum(["text", "voice", "category", "announcement", "forum", "stage"]),
    hidden: z.boolean().default(false),
    parentId: id.or(z.literal("")).default(""),
    topic: z.string().max(1024).default(""),
});

const channelEditSchema = z.object({
    name,
    parentId: id.or(z.literal("")).default(""),
    topic: z.string().max(1024).default(""),
});

const overwriteSchema = z.object({
    type: z.enum(["role", "member"]),
    permissions: z.partialRecord(permissionName, z.boolean().nullable()),
});

const memberActionSchema = z.object({
    action: z.enum(MOD_ACTIONS),
    reason: z.string().max(400).default(""),
    minutes: z.number().int().min(1).max(40320).default(10),
});

const moveSchema = z.object({ direction: z.enum(["up", "down"]) });
// the new order from top to bottom
const roleOrderSchema = z.object({ roleIds: z.array(id).min(1).max(250) });
const sidebarSchema = z.object({
    shown: z.array(z.object({ roleId: id, shown: z.boolean() })).max(250),
    order: z.array(id).max(250),
});
const sidebarRoleSchema = z.object({
    name: z.string().trim().min(1).max(100),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    // one standard emoji, or nothing
    icon: z.string().trim().regex(/^(\p{Extended_Pictographic}\uFE0F?(\u200D\p{Extended_Pictographic}\uFE0F?)*)?$/u, "Use one emoji"),
});
const wickSchema = z.object({ fix: z.enum(["admin", "allow", "trust", "channel", "button"]) });
const channelOrderSchema = z.object({
    channels: z.array(z.object({ id, parentId: id.or(z.literal("")) })).min(1).max(500),
});
const channelIdSchema = z.object({ channelId: id });
const hubSchema = z.object({ name, categoryId: id.or(z.literal("")).default("") });
const ticketStatusSchema = z.object({ action: z.enum(["resolve", "close", "reopen", "delete"]) });

const setupSchema = z.object({
    packs: z.array(z.enum(["basics", "voice", "support", "safety", "moderators", "worklogs", "lounge", "startup", "clock", "rules", "arrange", "channelEmojis", "cleanup", "verification"])).min(1, "Pick at least one"),
    skip: z.array(z.string().max(40)).max(60).optional(),
    names: z.record(z.string().max(40), z.string().trim().min(1).max(80)).optional(),
    startup: z.string().trim().max(2000).optional(),
    startupImage: z.string().max(500).optional(),
    timezone: z.string().max(60).default("UTC").refine((zone) => {
        try {
            new Intl.DateTimeFormat("en-GB", { timeZone: zone });
            return true;
        } catch {
            return false;
        }
    }, "Unknown time zone"),
});

const channelEmojiSchema = z.object({ emoji: z.string().trim().max(16) });

const altSchema = z.object({
    first: z.string().regex(/^\d{17,20}$/, "Use a Discord user ID"),
    second: z.string().regex(/^\d{17,20}$/, "Use a Discord user ID"),
    status: z.enum(["linked", "cleared"]),
});

export {
    channelEmojiSchema, altSchema, setupSchema, configSchema, roleSchema, channelSchema, channelEditSchema, overwriteSchema,
    memberActionSchema, moveSchema, roleOrderSchema, wickSchema, sidebarSchema, sidebarRoleSchema, channelOrderSchema, channelIdSchema, hubSchema, ticketStatusSchema,
};
