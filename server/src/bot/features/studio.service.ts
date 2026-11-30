// Importing modules
import {
    ActionRowBuilder, ButtonBuilder, ButtonInteraction, ButtonStyle, EmbedBuilder, Guild, GuildMember, GuildTextBasedChannel, Message,
    MessageFlags, StringSelectMenuBuilder, StringSelectMenuInteraction, TextChannel, Webhook,
} from "discord.js";
import { createHash, randomBytes } from "node:crypto";
import MessageAction from "../../shared/models/messageAction.model.js";
import Case from "../../shared/models/case.model.js";
import BotError from "../core/errors.js";
import logEvent from "../core/log.service.js";
import safeRoles from "./safe.roles.js";

const WEBHOOK_NAME = "Studio";

export type ButtonAction = "link" | "role" | "reply" | "ticket" | "verify" | "start" | "profile";

export interface DesignButton {
    label: string;
    action: ButtonAction;
    url: string;
    color: "primary" | "secondary" | "success" | "danger";
    emoji: string;
    roleId: string;
    mode: "toggle" | "give" | "remove";
    reply: string;
}

export interface DesignMenu {
    placeholder: string;
    multiple: boolean;
    options: { label: string; description: string; roleId: string }[];
}

export interface Design {
    content: string;
    embeds: {
        title: string; description: string; url: string; color: string; author: string; footer: string; image: string; thumbnail: string;
        fields: { name: string; value: string; inline: boolean }[];
    }[];
    buttons: DesignButton[];
    menu?: DesignMenu | null;
}

// buttons that start a feature of the bot need no record of their own
const FEATURES = { ticket: "ticket:open", verify: "verify:me", start: "onboard:start", profile: "profile:start" } as const;
const OWN_ID = /^(msg:|ticket:open:|verify:me:|onboard:start:|profile:start:)/;
const STYLES = { primary: ButtonStyle.Primary, secondary: ButtonStyle.Secondary, success: ButtonStyle.Success, danger: ButtonStyle.Danger };

const hex = (color: number | null) => `#${(color ?? 0x5b66f4).toString(16).padStart(6, "0")}`;
const plainButton: DesignButton = { label: "", action: "link", url: "", color: "secondary", emoji: "", roleId: "", mode: "toggle", reply: "" };

const embedsOf = (design: Design) => design.embeds.map((item) => {
    const embed = new EmbedBuilder().setColor(Number.parseInt(item.color.slice(1), 16));
    if (item.title) embed.setTitle(item.title);
    if (item.description) embed.setDescription(item.description);
    if (item.url) embed.setURL(item.url);
    if (item.author) embed.setAuthor({ name: item.author });
    if (item.footer) embed.setFooter({ text: item.footer });
    if (item.image) embed.setImage(item.image);
    if (item.thumbnail) embed.setThumbnail(item.thumbnail);
    if (item.fields.length) embed.addFields(item.fields);
    return embed;
});

// every part of a posted message that can be clicked
const componentsOf = (message: Message): any[] => message.components.flatMap((row: any) => row.components ?? []);
const idOf = (item: any): string => item.customId ?? item.data?.custom_id ?? "";
const foreign = (message: Message) => componentsOf(message).some((item) => !item.url && !OWN_ID.test(idOf(item)));

const mentions = (pings: boolean) => ({ parse: pings ? ["everyone" as const, "roles" as const, "users" as const] : [] });

/**
 * Posting, editing and removing messages from the dashboard, as the bot or under a custom name,
 * and running the buttons and menus those messages carry.
 */
class StudioService {
    constructor(private botId: string) {}

    // the id a button carries; the same job always gets the same one
    private async key(guildId: string, spec: object) {
        const hash = createHash("sha256").update(JSON.stringify(spec)).digest("hex");
        const doc = await MessageAction.findOneAndUpdate(
            { botId: this.botId, guildId, hash },
            { $setOnInsert: { key: randomBytes(16).toString("hex"), spec } },
            { upsert: true, returnDocument: "after" },
        );
        return `msg:${doc.key}`;
    }

    private requireSafe(guild: Guild, roleIds: string[]) {
        if (safeRoles(guild, roleIds).length < roleIds.length) {
            throw new BotError("A button gives a role I cannot hand out: it is above mine, has staff powers or no longer exists.");
        }
    }

    // what Discord is sent for a message designed in the workspace
    async build(guild: Guild, design: Design) {
        const buttons = [];
        for (const [index, item] of design.buttons.entries()) {
            const button = new ButtonBuilder().setLabel(item.label);
            if (item.emoji) button.setEmoji(item.emoji);
            if (item.action === "link") button.setStyle(ButtonStyle.Link).setURL(item.url);
            else {
                button.setStyle(STYLES[item.color]);
                if (item.action === "role") this.requireSafe(guild, [item.roleId]);
                button.setCustomId(item.action === "role" || item.action === "reply"
                    // the label keeps two buttons doing the same job apart
                    ? await this.key(guild.id, { type: item.action, index, label: item.label, color: item.color, emoji: item.emoji, roleId: item.roleId, mode: item.mode, reply: item.reply })
                    : `${FEATURES[item.action]}:${index}`);
            }
            buttons.push(button);
        }
        const rows: ActionRowBuilder<ButtonBuilder | StringSelectMenuBuilder>[] = [];
        for (let start = 0; start < buttons.length; start += 5) {
            rows.push(new ActionRowBuilder<ButtonBuilder>().addComponents(buttons.slice(start, start + 5)));
        }

        const { menu } = design;
        if (menu?.options.length) {
            this.requireSafe(guild, menu.options.map((option) => option.roleId));
            const select = new StringSelectMenuBuilder().setCustomId(await this.key(guild.id, { type: "menu", ...menu }))
                .setPlaceholder(menu.placeholder || "Choose")
                .setMinValues(0).setMaxValues(menu.multiple ? menu.options.length : 1)
                .addOptions(menu.options.map((option) => ({ label: option.label, value: option.roleId, description: option.description || undefined })));
            rows.push(new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(select));
        }
        const count = (text: string) => text.replaceAll("{count}", String(guild.memberCount)).replaceAll("{server}", guild.name);
        const embeds = design.embeds.map((embed) => ({ ...embed, title: count(embed.title), description: count(embed.description), footer: count(embed.footer) }));
        return { content: count(design.content), embeds: embedsOf({ ...design, embeds }), components: rows };
    }

    // posted messages turned back into something the workspace can edit
    private async designs(guildId: string, messages: Message[]) {
        const keys = messages.flatMap(componentsOf).map(idOf).filter((id) => id.startsWith("msg:")).map((id) => id.slice(4));
        const specs = new Map((await MessageAction.find({ botId: this.botId, guildId, key: { $in: keys } }).lean())
            .map((doc) => [`msg:${doc.key}`, doc.spec]));

        return messages.map((message): Design => {
            const items = componentsOf(message);
            const buttons = items.flatMap((item): DesignButton[] => {
                const data = item.data ?? item;
                const id = idOf(item);
                const base = {
                    ...plainButton, label: item.label ?? data.label ?? "", emoji: (item.emoji ?? data.emoji)?.name ?? "",
                    color: (Object.keys(STYLES) as (keyof typeof STYLES)[]).find((key) => STYLES[key] === (item.style ?? data.style)) ?? "secondary",
                };
                if (item.url ?? data.url) return [{ ...base, action: "link", url: item.url ?? data.url }];
                const feature = (Object.keys(FEATURES) as (keyof typeof FEATURES)[]).find((key) => id.startsWith(`${FEATURES[key]}:`));
                if (feature) return [{ ...base, action: feature }];
                const spec = specs.get(id);
                return spec && spec.type !== "menu" ? [{ ...base, action: spec.type, roleId: spec.roleId, mode: spec.mode, reply: spec.reply }] : [];
            });
            const spec = items.map((item) => specs.get(idOf(item))).find((item) => item?.type === "menu");
            return {
                content: message.content,
                embeds: message.embeds.map(({ data }) => ({
                    title: data.title ?? "", description: data.description ?? "", url: data.url ?? "", color: hex(data.color ?? null),
                    author: data.author?.name ?? "", footer: data.footer?.text ?? "", image: data.image?.url ?? "", thumbnail: data.thumbnail?.url ?? "",
                    fields: (data.fields ?? []).map((field) => ({ name: field.name, value: field.value, inline: Boolean(field.inline) })),
                })),
                buttons,
                menu: spec ? { placeholder: spec.placeholder, multiple: spec.multiple, options: spec.options } : null,
            };
        });
    }

    private async action(interaction: ButtonInteraction<"cached"> | StringSelectMenuInteraction<"cached">) {
        const doc = await MessageAction.findOne({ botId: this.botId, guildId: interaction.guildId, key: interaction.customId.slice(4) }).lean();
        if (!doc) throw new BotError("This button no longer works.");
        return doc.spec;
    }

    // adds and takes the roles a button or menu asks for
    private async change(member: GuildMember, add: string[], remove: string[]) {
        if (await Case.exists({ botId: this.botId, guildId: member.guild.id, userId: member.id, type: "quarantine", active: true })) {
            throw new BotError("You cannot change roles while in quarantine.");
        }
        const adding = add.filter((id) => !member.roles.cache.has(id));
        const removing = remove.filter((id) => member.roles.cache.has(id));
        if (adding.length) await member.roles.add(adding, "Chosen on a message");
        if (removing.length) await member.roles.remove(removing, "Chosen on a message");
        if (!adding.length && !removing.length) return "Nothing changed.";
        await logEvent(this.botId, member.guild, "members", `${member.user.tag} changed their roles on a message.`);
        const names = (ids: string[]) => ids.map((id) => `<@&${id}>`).join(" ");
        return [adding.length && `✅ Added ${names(adding)}`, removing.length && `➖ Removed ${names(removing)}`].filter(Boolean).join("\n");
    }

    async onButton(interaction: ButtonInteraction) {
        if (!interaction.inCachedGuild()) throw new BotError("Use this inside the server.");
        const { member, guild } = interaction;
        const spec = await this.action(interaction);
        if (spec.type === "reply") return spec.reply.replaceAll("{user}", `<@${member.id}>`).replaceAll("{server}", guild.name).replaceAll("{count}", String(guild.memberCount));
        this.requireSafe(guild, [spec.roleId]);
        const has = member.roles.cache.has(spec.roleId);
        const give = spec.mode === "give" || (spec.mode === "toggle" && !has);
        return this.change(member, give ? [spec.roleId] : [], give ? [] : [spec.roleId]);
    }

    async onSelect(interaction: StringSelectMenuInteraction) {
        if (!interaction.inCachedGuild()) throw new BotError("Use this inside the server.");
        const spec = await this.action(interaction);
        const usable = safeRoles(interaction.guild, spec.options.map((option: { roleId: string }) => option.roleId));
        const chosen = usable.filter((id) => interaction.values.includes(id)).slice(0, spec.multiple ? usable.length : 1);
        return this.change(interaction.member, chosen, usable.filter((id) => !chosen.includes(id)));
    }

    channel(guild: Guild, channelId: string): GuildTextBasedChannel {
        const channel = guild.channels.cache.get(channelId);
        if (!channel?.isTextBased()) throw new BotError("Pick a channel that holds messages.");
        return channel;
    }

    // the bot's own webhook of a channel, used to post under another name
    private async webhook(guild: Guild, channel: GuildTextBasedChannel, create: boolean) {
        if (!("fetchWebhooks" in channel)) throw new BotError("Custom names only work in normal channels.");
        const hooks = await (channel as TextChannel).fetchWebhooks();
        const own = hooks.find((hook) => hook.owner?.id === guild.client.user.id && hook.name === WEBHOOK_NAME && hook.token);
        if (own || !create) return own ?? null;
        return (channel as TextChannel).createWebhook({ name: WEBHOOK_NAME, reason: "Dashboard messages" });
    }

    // whether the bot can change a message, and through which webhook
    private async editor(guild: Guild, channel: GuildTextBasedChannel, message: Message) {
        const hook = message.webhookId ? await this.webhook(guild, channel, false).catch(() => null) : null;
        return { editable: this.editable(guild, message, hook), hook };
    }

    // cards of bot features cannot be rebuilt here, so only plain and workspace messages qualify
    private editable(guild: Guild, message: Message, hook: Webhook | null) {
        if (message.flags.has(MessageFlags.IsComponentsV2) || foreign(message)) return false;
        return message.webhookId ? message.webhookId === hook?.id : message.author.id === guild.client.user.id;
    }

    async history(guild: Guild, channelId: string) {
        const channel = this.channel(guild, channelId);
        const messages = [...(await channel.messages.fetch({ limit: 30 })).values()];
        const hook = await this.webhook(guild, channel, false).catch(() => null);
        const designs = await this.designs(guild.id, messages);
        return messages.map((message, index) => ({
            id: message.id,
            author: message.author.username,
            avatarUrl: message.author.displayAvatarURL({ size: 64 }),
            createdAt: message.createdTimestamp,
            attachments: message.attachments.size,
            editable: this.editable(guild, message, hook),
            design: designs[index],
        }));
    }

    async post(guild: Guild, channelId: string, design: Design, pings: boolean, as?: { name: string; avatarUrl: string }) {
        const channel = this.channel(guild, channelId);
        const body = { ...await this.build(guild, design), allowedMentions: mentions(pings) };
        if (!as?.name) return (await channel.send(body)).id;
        const hook = await this.webhook(guild, channel, true);
        return (await hook!.send({ ...body, username: as.name, avatarURL: as.avatarUrl || undefined })).id;
    }

    private async find(guild: Guild, channelId: string, messageId: string) {
        const channel = this.channel(guild, channelId);
        const message = await channel.messages.fetch(messageId).catch(() => null);
        if (!message) throw new BotError("That message no longer exists.");
        return { channel, message };
    }

    async edit(guild: Guild, channelId: string, messageId: string, design: Design, pings: boolean) {
        const { channel, message } = await this.find(guild, channelId, messageId);
        const { editable, hook } = await this.editor(guild, channel, message);
        if (!editable) throw new BotError("Only messages sent from this workspace or plain bot messages can be edited.");
        const body = { ...await this.build(guild, design), allowedMentions: mentions(pings) };
        if (message.webhookId) await hook!.editMessage(messageId, body);
        else await message.edit(body);
    }

    async remove(guild: Guild, channelId: string, messageId: string) {
        await (await this.find(guild, channelId, messageId)).message.delete();
    }
}

export default StudioService;
