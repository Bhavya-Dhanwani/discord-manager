// Importing modules
import { Command, CommandContext, options } from "./command.js";

const actor = ({ interaction }: CommandContext) => ({ member: interaction.member, name: interaction.user.tag });

const toggle = (shown: boolean) => async (context: CommandContext) => {
    const role = context.interaction.options.getRole("role", true);
    const changed = await context.services.sidebar.setShown(context.interaction.guild, [{ roleId: role.id, shown }], actor(context));
    if (!changed) return `<@&${role.id}> is already ${shown ? "shown separately" : "hidden"}.`;
    return `<@&${role.id}> is ${shown ? "now shown separately" : "no longer shown separately"} in the member list.`;
};

const sidebarCommands: Command[] = [
    {
        name: "sidebar",
        description: "Arrange the member list beside the chat",
        subcommands: [
            { name: "view", description: "See which roles are shown, in order", permission: "sidebar.manage", run: async ({ interaction, services }) => services.sidebar.summary(interaction.guild) },
            { name: "show", description: "Show a role as its own group", permission: "sidebar.manage", options: [options.role("role", "Role")], run: toggle(true) },
            { name: "hide", description: "Stop showing a role as its own group", permission: "sidebar.manage", options: [options.role("role", "Role")], run: toggle(false) },
            {
                name: "move",
                description: "Move a shown role up or down the member list",
                permission: "sidebar.manage",
                options: [options.role("role", "Role"), options.number("place", "New place, 1 is the top", true, { min_value: 1, max_value: 250 })],
                run: async (context) => {
                    const { interaction, services } = context;
                    const moved = await services.sidebar.place(interaction.guild, interaction.options.getRole("role", true).id, interaction.options.getInteger("place", true), actor(context));
                    return `${moved ? "Moved." : "It is already there."}\n\n${services.sidebar.summary(interaction.guild)}`;
                },
            },
        ],
    },
];

export default sidebarCommands;
