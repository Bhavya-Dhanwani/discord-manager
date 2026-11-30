// Importing modules
import { z } from "zod";

const id = z.string().regex(/^\d{17,20}$/);
const link = z.url({ protocol: /^https?$/ }).max(1000);
const optionalLink = link.or(z.literal("")).default("");
const words = (max: number) => z.string().max(max).default("");

const design = z.object({
    content: words(2000),
    embeds: z.array(z.object({
        title: words(256), description: words(4096), url: optionalLink, color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#5b66f4"),
        author: words(256), footer: words(2048), image: optionalLink, thumbnail: optionalLink,
        fields: z.array(z.object({ name: z.string().min(1).max(256), value: z.string().min(1).max(1024), inline: z.boolean().default(false) })).max(10).default([]),
    }).refine((embed) => Boolean(embed.title || embed.description || embed.author || embed.footer || embed.image || embed.thumbnail || embed.fields.length), "A card needs some text or a picture")).max(5).default([]),
    buttons: z.array(z.object({
        label: z.string().trim().min(1).max(80),
        action: z.enum(["link", "role", "reply", "ticket", "verify", "start", "profile"]).default("link"),
        url: optionalLink,
        color: z.enum(["primary", "secondary", "success", "danger"]).default("secondary"),
        emoji: z.string().trim().regex(/^(\p{Extended_Pictographic}\uFE0F?(\u200D\p{Extended_Pictographic}\uFE0F?)*)?$/u, "Use one emoji").default(""),
        roleId: id.or(z.literal("")).default(""),
        mode: z.enum(["toggle", "give", "remove"]).default("toggle"),
        reply: words(1500),
    })
        .refine((button) => button.action !== "link" || button.url, "A link button needs a link")
        .refine((button) => button.action !== "role" || button.roleId, "Choose the role the button gives")
        .refine((button) => button.action !== "reply" || button.reply.trim(), "Write what the button replies")).max(20).default([]),
    menu: z.object({
        placeholder: words(100),
        multiple: z.boolean().default(false),
        options: z.array(z.object({ label: z.string().trim().min(1).max(100), description: words(100), roleId: id })).min(1).max(25)
            .refine((list) => new Set(list.map((item) => item.roleId)).size === list.length, "Use each role once"),
    }).nullish(),
}).refine((value) => Boolean(value.content.trim() || value.embeds.length), "Write a message or add a card");

const postSchema = z.object({
    message: design,
    pings: z.boolean().default(false),
    as: z.object({
        name: z.string().trim().max(80).default("").refine((name) => !/discord|clyde/i.test(name), "Discord does not allow that name"),
        avatarUrl: optionalLink,
    }).optional(),
});
const editSchema = z.object({ message: design, pings: z.boolean().default(false) });
const templateSchema = z.object({ name: z.string().trim().min(1).max(60), message: design });
const webhookSchema = z.object({ channelId: id, name: z.string().trim().min(1).max(80) });
const feedSchema = z.object({
    kind: z.enum(["youtube", "rss", "incoming"]),
    name: z.string().trim().min(1).max(60),
    link: words(500),
    channelId: id,
    template: z.string().trim().max(1500).optional(),
}).refine((value) => value.kind === "incoming" || value.link.trim(), "Paste a link");
const feedSwitchSchema = z.object({ enabled: z.boolean() });

export { postSchema, editSchema, templateSchema, webhookSchema, feedSchema, feedSwitchSchema };
