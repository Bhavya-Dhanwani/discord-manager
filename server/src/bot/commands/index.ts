// Importing modules
import {
    ApplicationCommandOptionType, ApplicationCommandType, AutocompleteInteraction, ChatInputCommandInteraction,
    RESTPostAPIChatInputApplicationCommandsJSONBody as CommandJson, GuildMember, Message, MessageComponentInteraction, MessageFlags,
} from "discord.js";
import configStore from "../core/config.store.js";
import BotError from "../core/errors.js";
import card, { Tone } from "../core/reply.js";
import toAccessMember from "../core/member.js";
import { hasPermission } from "../core/access.js";
import type { Permission } from "../../shared/constants/permissions.constants.js";
import type { BotServices } from "../core/services.js";
import { customDefinitions, customFor, runCustom } from "../features/custom.command.js";
import type { Guild } from "discord.js";
import { Command, options, Subcommand } from "./command.js";
import { CATEGORIES, helpCard, HelpSource } from "./help.js";
import SlidingWindow from "../core/window.js";
import type { GuildConfig } from "../../shared/schemas/guildConfig.schema.js";
import moderationCommands from "./moderation.commands.js";
import communityCommands from "./community.commands.js";
import levelCommands from "./levels.commands.js";
import groupCommands from "./group.commands.js";
import extraCommands from "./extra.commands.js";
import formCommands from "./form.commands.js";
import chatCommands from "./chat.commands.js";
import sidebarCommands from "./sidebar.commands.js";
import permissionCommands from "./permission.commands.js";

const help: Command = {
    name: "help",
    description: "A guide to everything you can do",
    options: [options.text("category", "Open one family of commands", false, {
        choices: [...CATEGORIES.map((item) => ({ name: item.title, value: item.key })), { name: "This server's commands", value: "custom" }],
    })],
    run: async ({ interaction, config }) => helpCard(source(), viewer(interaction.member, config), interaction.options.getString("category") ?? ""),
};

const commands: Command[] = [...moderationCommands, ...communityCommands, ...levelCommands, ...groupCommands, ...extraCommands, ...formCommands, ...chatCommands, ...sidebarCommands, ...permissionCommands, help];

// the colour and heading of each family of replies
const THEMES: [Command[], Tone][] = [
    [moderationCommands, "moderation"], [communityCommands, "tickets"], [levelCommands, "levels"],
    [groupCommands, "groups"], [extraCommands, "extras"], [formCommands, "extras"], [chatCommands, "groups"], [sidebarCommands, "extras"], [permissionCommands, "moderation"],
];
const toneOf = (command: Command): Tone => THEMES.find(([list]) => list.includes(command))?.[1] ?? "done";

const source = (): HelpSource => ({ commands, moderation: moderationCommands, gateOf });
const viewer = (member: GuildMember, config: GuildConfig) => {
    const bot = member.client.user;
    return { member, config, botName: bot.username, avatar: bot.displayAvatarURL?.() };
};

// the typed versions, !help and !h, answered where everyone can see
const typedHelp = new SlidingWindow();
async function runTextHelp(message: Message, services: BotServices) {
    if (!message.inGuild() || message.author.bot || !message.member) return;
    const config = await configStore.get(services.botId, message.guildId);
    const { prefix, customCommands } = config.community;
    if (!prefix || !message.content.startsWith(prefix)) return;
    const [name, category] = message.content.slice(prefix.length).toLowerCase().split(/\s+/);
    // a server's own command of the same name wins
    if ((name !== "help" && name !== "h") || customCommands.some((item) => item.name === name)) return;
    if (typedHelp.hit(`${message.guildId}:${message.author.id}`, 3000) > 1) return;
    await message.reply({ ...helpCard(source(), viewer(message.member, config), category), allowedMentions: { parse: [], repliedUser: false } });
}

// the menu and page buttons: a private guide changes in place, a shared one answers privately
async function onHelp(interaction: MessageComponentInteraction<"cached">, services: BotServices) {
    const config = await configStore.get(services.botId, interaction.guildId);
    const [, action, key, page] = interaction.customId.split(":");
    const chosen = interaction.isStringSelectMenu() ? interaction.values[0] : action === "page" ? key : "";
    const answer = helpCard(source(), viewer(interaction.member, config), chosen, Number(page) || 0);
    if (interaction.message.flags.has(MessageFlags.Ephemeral)) await interaction.update(answer);
    else await interaction.reply({ ...answer, flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
}

// a name of two words, such as "work done", becomes a group holding that subcommand
function subcommandOptions(subcommands: Subcommand[]) {
    const list: any[] = [];
    for (const sub of subcommands) {
        const [first, second] = sub.name.split(" ");
        const entry = { type: ApplicationCommandOptionType.Subcommand as const, name: second ?? first, description: sub.description, options: sub.options ?? [] };
        if (!second) { list.push(entry); continue; }
        let group = list.find((item) => item.name === first);
        if (!group) {
            group = { type: ApplicationCommandOptionType.SubcommandGroup, name: first, description: `Staff ${first}`, options: [] };
            list.push(group);
        }
        group.options.push(entry);
    }
    return list;
}

// the definitions sent to Discord when registering slash commands
export const commandDefinitions: CommandJson[] = commands.map((command) => ({
    type: ApplicationCommandType.ChatInput,
    name: command.name,
    description: command.description,
    options: "subcommands" in command ? subcommandOptions(command.subcommands) : command.options ?? [],
}));

const builtIn = new Set(commandDefinitions.map((command) => command.name));
const isReserved = (name: string) => builtIn.has(name);

// registers the built in commands together with the ones this server made
async function registerCommands(botId: string, guild: Guild) {
    const own = (await customFor(botId, guild)).filter((command) => !isReserved(command.name));
    await guild.commands.set([...commandDefinitions, ...customDefinitions(own)]);
}

// the everyday permission behind each command that names none itself; privacy and help stay open
const GATES: Record<string, Permission> = {
    "rank": "levels.view", "leaderboard": "levels.view", "daily": "levels.view", "points": "levels.view", "profile": "levels.view", "myprofile": "levels.view", "chat": "levels.view",
    "serverinfo": "general.info", "tag": "general.info",
    "staff": "staff.self", "team": "teams.use", "music": "music.play", "sound": "music.sounds", "ticket open": "tickets.open",
    "voice": "voice.own", "record": "audio.record",
};
const gateOf = (command: string, subcommand?: string) => GATES[subcommand ? `${command} ${subcommand}` : command] ?? GATES[command];

// the code behind a command or one of its subcommands
function findHandler(name: string, subcommand?: string): Subcommand | undefined {
    const command = commands.find((item) => item.name === name);
    return command && ("subcommands" in command ? command.subcommands.find((sub) => sub.name === subcommand) : command);
}

// answers while someone types; nothing is suggested to a person who may not run the command
async function runAutocomplete(interaction: AutocompleteInteraction<"cached">, services: BotServices) {
    const command = commands.find((item) => item.name === interaction.commandName);
    const handler: Subcommand | undefined = command && ("subcommands" in command
        ? command.subcommands.find((sub) => sub.name === interaction.options.getSubcommand())
        : command);
    if (!handler?.autocomplete) return interaction.respond([]);
    const config = await configStore.get(services.botId, interaction.guildId);
    if (handler.permission && !hasPermission(toAccessMember(interaction.member), config, handler.permission)) return interaction.respond([]);
    return interaction.respond((await handler.autocomplete({ interaction, services })).slice(0, 25));
}

// finds the command, checks the caller's permission and replies with the result
async function runCommand(interaction: ChatInputCommandInteraction<"cached">, services: BotServices) {
    const command = commands.find((item) => item.name === interaction.commandName);
    const handler: Subcommand | undefined = command && ("subcommands" in command
        ? command.subcommands.find((sub) => sub.name === [interaction.options.getSubcommandGroup?.(false), interaction.options.getSubcommand()].filter(Boolean).join(" "))
        : command);
    if (!command) {
        const own = (await customFor(services.botId, interaction.guild)).find((item) => item.name === interaction.commandName);
        if (own) await runCustom(interaction, services, own);
        return;
    }
    if (!handler) return;

    await interaction.deferReply({ flags: handler.isPublic ? undefined : "Ephemeral" });
    const config = await configStore.get(services.botId, interaction.guildId);
    // voice room controls check inside the feature, which the panel buttons share
    const gate = command.name === "voice" ? undefined : gateOf(command.name, "subcommands" in command ? handler.name : undefined);
    const needed = handler.permission ?? gate;
    if (needed && !hasPermission(toAccessMember(interaction.member), config, needed)) {
        throw new BotError("You do not have permission to use this command.");
    }
    const result = await handler.run({ interaction, services, config });
    // an empty answer means the command has already replied
    if (result === "") return;
    await interaction.editReply(typeof result === "string" ? card(result, toneOf(command!)) : result);
}

export { findHandler, gateOf, onHelp, runTextHelp, source as helpSource, isReserved, registerCommands, runAutocomplete };
export default runCommand;
