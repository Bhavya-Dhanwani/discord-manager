// Importing modules
import BotError from "../core/errors.js";
import { applyMemberAccess } from "../features/member.access.js";
import { EVERYDAY_PERMISSIONS } from "../../shared/constants/permissions.constants.js";
import { Command, CommandContext, Subcommand, options } from "./command.js";

const which = options.text("permission", "Start typing to search", true, { autocomplete: true });
const targets = [options.role("role", "A role", false), options.user("member", "Or a member", false)];

// the one role or member named in the command
function target({ interaction }: CommandContext, needed = true) {
    const role = interaction.options.getRole("role");
    const member = interaction.options.getMember("member");
    if (interaction.options.getUser("member") && !member) throw new BotError("That person is not in this server.");
    if (role && member) throw new BotError("Choose a role or a member, not both.");
    if (role) return { role };
    if (member) return { member };
    if (needed) throw new BotError("Choose a role or a member.");
    return null;
}

// suggests permissions by their plain names while the person types
const suggest = (everyday = false): Subcommand["autocomplete"] => async ({ interaction, services }) => {
    const typed = String(interaction.options.getFocused()).toLowerCase();
    return Object.entries(await services.permissions.labels(interaction.guildId))
        .filter(([key]) => !everyday || (EVERYDAY_PERMISSIONS as readonly string[]).includes(key))
        .filter(([key, label]) => `${key} ${label}`.toLowerCase().includes(typed))
        .map(([key, label]) => ({ name: label.slice(0, 100), value: key }));
};

const change = (on: boolean) => (context: CommandContext) =>
    context.services.permissions.set(context.interaction.member, target(context)!, context.interaction.options.getString("permission", true), on);

const permissionCommands: Command[] = [
    {
        name: "permission",
        description: "Give or take away bot permissions",
        subcommands: [
            { name: "allow", description: "Give a permission to a role or member", permission: "permissions.manage", options: [which, ...targets], run: change(true), autocomplete: suggest() },
            { name: "deny", description: "Take a permission from a role or member", permission: "permissions.manage", options: [which, ...targets], run: change(false), autocomplete: suggest() },
            {
                name: "everyone",
                description: "Switch an everyday feature on or off for everyone",
                permission: "permissions.manage",
                options: [which, options.toggle("allowed", "May everyone use it?")],
                run: ({ interaction, services }) => services.permissions.setEveryone(interaction.member, interaction.options.getString("permission", true), interaction.options.getBoolean("allowed", true)),
                autocomplete: suggest(true),
            },
            {
                name: "channels",
                description: "Let newcomers only read and verify, and members take part, copying one channel",
                permission: "permissions.manage",
                options: [options.channel("template", "A channel the member role is already set up on, such as general")],
                run: async ({ interaction, config }) => {
                    // this rewrites who sees what everywhere, so it is the owner's to run
                    if (interaction.user.id !== interaction.guild.ownerId) throw new BotError("Only the server owner can do this.");
                    const { done, failed } = await applyMemberAccess(
                        interaction.guild, config.community.verifyRoleId, interaction.options.getChannel("template", true).id, config.tickets.channelId,
                    );
                    return `Set up ${done} channels. Newcomers see only welcome, rules, verify and the counters; staff channels were left alone.${failed.length ? `
I could not change: ${failed.join(", ")}.` : ""}`;
                },
            },
            {
                name: "list",
                description: "See what a role, a member or everyone may do",
                permission: "permissions.manage",
                options: targets,
                run: (context) => context.services.permissions.list(context.interaction.guild, target(context, false)),
            },
        ],
    },
];

export default permissionCommands;
