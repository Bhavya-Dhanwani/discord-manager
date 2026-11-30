// Importing modules
import {
    ActionRowBuilder, ButtonBuilder, ButtonStyle, ContainerBuilder, GuildMember, MessageFlags, SectionBuilder, SeparatorBuilder,
    StringSelectMenuBuilder, TextDisplayBuilder, ThumbnailBuilder,
} from "discord.js";
import toAccessMember from "../core/member.js";
import { hasPermission } from "../core/access.js";
import { isTicketStaff } from "../features/ticket.access.js";
import { mayUse } from "../features/custom.rules.js";
import type { Permission } from "../../shared/constants/permissions.constants.js";
import type { GuildConfig } from "../../shared/schemas/guildConfig.schema.js";
import type { Command, Subcommand } from "./command.js";

// the families commands are listed under; a command named nowhere falls under the last one
const CATEGORIES = [
    { key: "moderation", emoji: "🛡️", title: "Moderation and safety", subtitle: "Warnings, bans, channels, roles and permissions", commands: ["userreport", "accounts", "permission"] },
    { key: "tickets", emoji: "🎫", title: "Tickets", subtitle: "Private support threads with the staff", commands: ["ticket"] },
    { key: "levels", emoji: "🏆", title: "Levels and profile", subtitle: "XP, rank cards, profiles, chats and privacy", commands: ["rank", "leaderboard", "daily", "give", "points", "profile", "myprofile", "privacy", "chat"] },
    { key: "groups", emoji: "👥", title: "Staff and teams", subtitle: "Staff records, work, and member teams", commands: ["staff", "team"] },
    { key: "voice", emoji: "🔊", title: "Voice rooms and audio", subtitle: "Your own room, music and recording", commands: ["voice", "music", "sound", "record"] },
    { key: "server", emoji: "✨", title: "Server tools", subtitle: "Server information, tags, forms and more", commands: [] as string[] },
] as const;

// the typed versions, shown beside their slash commands
const TYPED: Record<string, string[]> = { "profile view": ["profile"], rank: ["rank", "r"], daily: ["daily", "d"], leaderboard: ["lb"], help: ["help", "h"] };

// Discord allows 4000 characters of text in one message
const PAGE = 3200;

export interface HelpSource {
    commands: Command[];
    // listed under moderation, whatever they are named
    moderation: Command[];
    gateOf(command: string, subcommand?: string): Permission | undefined;
}

export interface HelpViewer {
    member: GuildMember;
    config: GuildConfig;
    botName: string;
    avatar?: string;
}

const usage = (sub: Subcommand) => (sub.options ?? []).map((option) => (option.required ? ` <${option.name}>` : ` [${option.name}]`)).join("");

// the commands this person may actually run, each as an entry of its family
function entries(source: HelpSource, { member, config }: HelpViewer) {
    const access = toAccessMember(member);
    const staff = isTicketStaff(member, config);
    const prefix = config.community.prefix;
    const found = new Map<string, { name: string; blocks: string[] }[]>();
    for (const command of source.commands) {
        const grouped = "subcommands" in command;
        const blocks = (grouped ? command.subcommands : [command]).flatMap((sub) => {
            const needed = sub.permission ?? source.gateOf(command.name, grouped ? sub.name : undefined);
            if (needed && !hasPermission(access, config, needed)) return [];
            // handling a ticket is checked against its staff, apart from ending your own
            if (!needed && command.name === "ticket" && !staff && !["close", "resolve"].includes(sub.name)) return [];
            const full = grouped ? `${command.name} ${sub.name}` : command.name;
            const typed = prefix ? (TYPED[full] ?? []).map((name) => ` • \`${prefix}${name}\``).join("") : "";
            return [`• \`/${full}${usage(sub)}\`${typed}\n-# ${sub.description}`];
        });
        if (!blocks.length) continue;
        const key = source.moderation.includes(command) ? "moderation"
            : CATEGORIES.find((item) => (item.commands as readonly string[]).includes(command.name))?.key ?? "server";
        found.set(key, [...found.get(key) ?? [], { name: command.name, blocks }]);
    }

    const own = [
        ...config.commands.list.filter((item) => mayUse(item, access, config)).map((item) => `• \`/${item.name}\`\n-# ${item.description}`),
        ...(prefix ? config.community.customCommands.map((item) => `• \`${prefix}${item.name}\``) : []),
    ];
    const families: { key: string; emoji: string; title: string; subtitle: string; names: string[]; blocks: string[] }[] = CATEGORIES
        .filter((item) => found.has(item.key))
        .map((item) => ({ ...item, names: found.get(item.key)!.map((entry) => `/${entry.name}`), blocks: found.get(item.key)!.flatMap((entry) => entry.blocks) }));
    if (own.length) {
        families.push({ key: "custom", emoji: "🧩", title: "This server's commands", subtitle: "Made by the server's staff", names: own.map((block) => block.split("`")[1]), blocks: own });
    }
    return families;
}

// splits a long family into pages that each fit in one message
function pages(blocks: string[]) {
    const list: string[] = [];
    for (const block of blocks) {
        const last = list.at(-1);
        if (last !== undefined && last.length + block.length + 2 <= PAGE) list[list.length - 1] = `${last}\n\n${block}`;
        else list.push(block.slice(0, PAGE));
    }
    return list;
}

const text = (content: string) => new TextDisplayBuilder().setContent(content);

/**
 * The guide: an overview of every family, or one family in full. It lists only what the reader may
 * run, and a menu underneath moves between the families.
 */
function helpCard(source: HelpSource, viewer: HelpViewer, key = "", page = 0) {
    const families = entries(source, viewer);
    const chosen = families.find((item) => item.key === key);
    const prefix = viewer.config.community.prefix;
    const container = new ContainerBuilder().setAccentColor(0x5b66f4);
    const buttons: ButtonBuilder[] = [];

    if (!chosen) {
        const role = families.some((item) => item.key === "moderation") ? "Staff" : "Member";
        const heading = [
            `## ${viewer.botName} command guide`,
            `-# Viewing as: **${role}**${prefix ? `  |  Prefix: \`${prefix}\`` : ""}`,
        ].join("\n");
        const how = [
            "• **Slash commands:** type `/` to see each command and what it asks for.",
            prefix ? `• **Typed commands:** such as \`${prefix}profile\`, \`${prefix}rank\` and \`${prefix}daily\`.` : "",
        ].filter(Boolean).join("\n");
        if (viewer.avatar) {
            container.addSectionComponents(new SectionBuilder().addTextDisplayComponents(text(heading), text(how))
                .setThumbnailAccessory(new ThumbnailBuilder({ media: { url: viewer.avatar } })));
        } else container.addTextDisplayComponents(text(heading), text(how));
        container.addSeparatorComponents(new SeparatorBuilder());
        const overview = families.map((item) => `### ${item.emoji} ${item.title}\n-# ${item.subtitle}\n${item.names.map((name) => `\`${name}\``).join(" • ")}`);
        container.addTextDisplayComponents(text(overview.join("\n").slice(0, PAGE)));
    } else {
        const all = pages(chosen.blocks);
        const at = Math.min(Math.max(page, 0), all.length - 1);
        container.addTextDisplayComponents(text(`## ${chosen.emoji} ${chosen.title}\n-# ${chosen.subtitle}`))
            .addSeparatorComponents(new SeparatorBuilder())
            .addTextDisplayComponents(text(all[at]))
            .addSeparatorComponents(new SeparatorBuilder())
            .addTextDisplayComponents(text(`-# \`<needed>\` \`[optional]\`${all.length > 1 ? `  |  Page ${at + 1} of ${all.length}` : ""}`));
        buttons.push(new ButtonBuilder().setCustomId("help:home").setLabel("Overview").setStyle(ButtonStyle.Secondary));
        if (all.length > 1) {
            buttons.push(
                new ButtonBuilder().setCustomId(`help:page:${chosen.key}:${at - 1}`).setLabel("Previous").setStyle(ButtonStyle.Primary).setDisabled(at === 0),
                new ButtonBuilder().setCustomId(`help:page:${chosen.key}:${at + 1}`).setLabel("Next").setStyle(ButtonStyle.Primary).setDisabled(at === all.length - 1),
            );
        }
    }

    const menu = new StringSelectMenuBuilder().setCustomId("help:pick").setPlaceholder("Pick a category to see its commands")
        .addOptions(families.map((item) => ({ label: item.title, value: item.key, emoji: item.emoji, description: item.subtitle.slice(0, 100), default: item.key === chosen?.key })));
    const components = [
        container,
        ...(families.length ? [new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(menu)] : []),
        ...(buttons.length ? [new ActionRowBuilder<ButtonBuilder>().addComponents(buttons)] : []),
    ];
    return { flags: MessageFlags.IsComponentsV2 as const, components, allowedMentions: { parse: [] } };
}

export { CATEGORIES, helpCard };
