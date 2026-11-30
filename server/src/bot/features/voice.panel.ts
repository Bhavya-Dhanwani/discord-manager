// Importing modules
import {
    ActionRowBuilder, AttachmentBuilder, ButtonBuilder, ButtonStyle, ContainerBuilder, MediaGalleryBuilder,
    MessageComponentInteraction, MessageFlags, ModalBuilder, ModalSubmitInteraction, PermissionFlagsBits,
    StringSelectMenuBuilder, TextDisplayBuilder, TextInputBuilder, TextInputStyle, UserSelectMenuBuilder, VoiceChannel,
} from "discord.js";
import BotError from "../core/errors.js";
import TempRoom from "../../shared/models/tempRoom.model.js";
import card from "../core/reply.js";
import logger from "../../shared/config/logger.config.js";
import { ACTIVE_ICONS, buttonEmojis, CONTROLS, guideImage } from "./voice.art.js";
import type VoiceService from "./voice.service.js";
import type { RoomAction } from "./voice.service.js";
import configStore from "../core/config.store.js";
import picture from "../../shared/utils/picture.util.js";

export const VOICE_REGIONS = [
    "auto", "brazil", "hongkong", "india", "japan", "rotterdam", "russia", "singapore", "southafrica",
    "sydney", "us-central", "us-east", "us-south", "us-west",
];

// actions that need text typed into a pop-up
const PROMPTS: Partial<Record<string, { title: string; max: number }>> = {
    name: { title: "New room name", max: 100 },
    limit: { title: "Member limit (0 for none)", max: 2 },
    status: { title: "Room status", max: 500 },
};

// each toggle with the permission that shows it is active and the actions that turn it on and off
const TOGGLES = {
    togglelock: { flag: null, on: "lock", off: "unlock" },
    togglehide: { flag: PermissionFlagsBits.ViewChannel, on: "hide", off: "unhide" },
    togglechat: { flag: PermissionFlagsBits.SendMessages, on: "chat", off: "chat" },
    togglesound: { flag: PermissionFlagsBits.UseSoundboard, on: "soundboard", off: "soundboard" },
} as const;

// the panel message of each room, so it can show the current state
const panels = new Map<string, { id: string; ownerId: string }>();

// a lock is kept with the room; hiding and chat show in the channel's own permissions
const isLocked = async (channelId: string) => Boolean(await TempRoom.exists({ channelId, locked: true }));
const isActive = (channel: VoiceChannel, action: keyof typeof TOGGLES, locked: boolean) => action === "togglelock"
    ? locked
    : Boolean(channel.permissionOverwrites.cache.get(channel.guild.roles.everyone.id)?.deny.has(TOGGLES[action].flag!));

const row = <T extends ButtonBuilder | StringSelectMenuBuilder | UserSelectMenuBuilder>(...items: T[]) =>
    new ActionRowBuilder<T>().addComponents(items);

// the control message posted in a room's own chat
async function roomPanel(botId: string, channel: VoiceChannel, ownerId: string) {
    const { voice: look } = await configStore.get(botId, channel.guild.id);
    const own = await picture(botId, channel.guild.id, look.panelImage, "room-panel");
    const [emojis, guide, locked] = await Promise.all([buttonEmojis(channel.client), own ? null : guideImage(), isLocked(channel.id)]);
    const state = [
        locked ? "🔒 Locked" : "🔓 Open",
        isActive(channel, "togglehide", locked) ? "🙈 Hidden" : "👀 Visible",
        isActive(channel, "togglechat", locked) ? "🔇 Chat off" : "💬 Chat on",
        isActive(channel, "togglesound", locked) ? "🔕 Soundboard off" : "🔊 Soundboard on",
    ].join("  ·  ");

    const rows = CONTROLS.map((controls) => row(...controls.map((control) => {
        const toggled = control.action in TOGGLES && isActive(channel, control.action as keyof typeof TOGGLES, locked);
        const icon = toggled ? ACTIVE_ICONS[control.action as keyof typeof ACTIVE_ICONS] : control.icon;
        const id = emojis.get(icon);
        return new ButtonBuilder()
            .setCustomId(`voice:button:${control.action}`)
            .setStyle(control.action === "askdelete" ? ButtonStyle.Danger : toggled ? ButtonStyle.Primary : ButtonStyle.Secondary)
            .setEmoji(id ? { id } : { name: control.fallback });
    })));

    const container = new ContainerBuilder()
        .setAccentColor(Number.parseInt(look.panelColor.slice(1), 16))
        .addTextDisplayComponents(new TextDisplayBuilder().setContent([`### ${look.panelTitle}`, look.panelText, `Owner <@${ownerId}>`, state].filter(Boolean).join("\n")))
        .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ media: { url: own?.url ?? "attachment://room-guide.png" }, description: own ? look.panelTitle : "What each button does" }))
        .addActionRowComponents(...rows)
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(own ? "-# Only the owner can use the buttons." : "-# Buttons match the picture. Only the owner can use them."));

    return {
        flags: MessageFlags.IsComponentsV2 as const,
        components: [container],
        files: own ? own.files : [new AttachmentBuilder(guide!, { name: "room-guide.png" })],
    };
}

// posts a fresh panel and remembers it
async function postPanel(botId: string, channel: VoiceChannel, ownerId: string) {
    const message = await channel.send(await roomPanel(botId, channel, ownerId));
    panels.set(channel.id, { id: message.id, ownerId });
}

// redraws the remembered panel after something about the room changed
async function refreshPanel(botId: string, channel: VoiceChannel, ownerId: string) {
    const panel = panels.get(channel.id);
    if (!panel) return;
    panel.ownerId = ownerId;
    try {
        // asking Discord for the room, because the cached copy lags behind a change just made
        const current = await channel.fetch(true) as VoiceChannel;
        const { flags, ...contents } = await roomPanel(botId, current, ownerId);
        await channel.messages.edit(panel.id, { ...contents, flags, attachments: [] });
    } catch (error) {
        logger.debug({ err: error }, "Could not redraw a room panel");
    }
}

// forgets the panel of a deleted room
const forgetPanel = (channelId: string) => panels.delete(channelId);

// answers every click, menu choice and pop-up that comes from a room panel
export async function onPanel(interaction: MessageComponentInteraction | ModalSubmitInteraction, voice: VoiceService) {
    if (!interaction.inCachedGuild()) return;
    const member = interaction.member;
    const channel = member.voice.channel as VoiceChannel | null;
    // a panel only ever controls the room it was posted in
    if (!channel || channel.id !== interaction.channelId) throw new BotError("Join this voice room to use its controls.");

    const [, kind, argument] = interaction.customId.split(":");
    const ephemeral = { flags: MessageFlags.Ephemeral } as const;
    const isButton = interaction.isButton();

    // pop-ups and follow-up menus must be the first answer, so they come before deferring
    const prompt = isButton ? PROMPTS[argument] : undefined;
    if (isButton && prompt) {
        const input = new TextInputBuilder().setCustomId("value").setLabel(prompt.title).setStyle(TextInputStyle.Short).setMaxLength(prompt.max).setRequired(true);
        await interaction.showModal(new ModalBuilder().setCustomId(`voice:modal:${argument}`).setTitle(prompt.title)
            .addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(input)));
        return;
    }
    if (isButton && argument === "askdelete") {
        const confirm = new ButtonBuilder().setCustomId("voice:button:delete").setLabel("Yes, delete it").setStyle(ButtonStyle.Danger);
        await interaction.reply({ ...ephemeral, content: "Delete this room?", components: [row(confirm)] });
        return;
    }
    if (isButton && argument === "askregion") {
        const menu = new StringSelectMenuBuilder().setCustomId("voice:region").setPlaceholder("Choose a voice region")
            .addOptions(VOICE_REGIONS.map((value) => ({ value, label: value === "auto" ? "Automatic" : value })));
        await interaction.reply({ ...ephemeral, content: "Voice region", components: [row(menu)] });
        return;
    }
    if (isButton && argument.startsWith("pick-")) {
        const action = argument.slice(5);
        const control = CONTROLS.flat().find((item) => item.action === argument);
        await interaction.reply({
            ...ephemeral,
            content: `**${control?.label ?? action}** · who?`,
            components: [row(new UserSelectMenuBuilder().setCustomId(`voice:user:${action}`).setPlaceholder("Pick a member"))],
        });
        return;
    }

    // the clicked message is the panel itself, which also restores memory of it after a restart
    if (isButton && argument !== "delete") {
        panels.set(channel.id, { id: interaction.message.id, ownerId: panels.get(channel.id)?.ownerId ?? member.id });
    }

    await interaction.deferReply(ephemeral);
    let reply: string;
    if (interaction.isModalSubmit()) {
        const value = interaction.fields.getTextInputValue("value").trim();
        if (!value) throw new BotError("Enter some text.");
        if (argument === "limit" && !/^\d{1,2}$/.test(value)) throw new BotError("Enter a number from 0 to 99.");
        reply = await voice.control({ action: argument as RoomAction, member, text: value, amount: Number(value) });
    } else if (interaction.isStringSelectMenu()) {
        reply = await voice.control({ action: "region", member, text: interaction.values[0] });
    } else if (interaction.isUserSelectMenu()) {
        const target = await member.guild.members.fetch(interaction.values[0]).catch(() => null);
        reply = await voice.control({ action: argument as RoomAction, member, target });
    } else if (argument in TOGGLES) {
        const toggle = argument as keyof typeof TOGGLES;
        const active = isActive(channel, toggle, await isLocked(channel.id));
        // "active" means the restriction is on, so pressing again lifts it
        reply = await voice.control({ action: active ? TOGGLES[toggle].off : TOGGLES[toggle].on, member, allowed: active });
    } else {
        reply = await voice.control({ action: (kind === "button" ? argument : kind) as RoomAction, member });
    }
    // the room may be gone after deleting it
    await interaction.editReply(card(reply)).catch(() => {});
}

export { roomPanel, postPanel, refreshPanel, forgetPanel };
