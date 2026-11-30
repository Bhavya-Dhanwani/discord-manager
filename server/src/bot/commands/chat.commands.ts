// Importing modules
import BotError from "../core/errors.js";
import card from "../core/reply.js";
import { Command, CommandContext, options } from "./command.js";

// the member named in the command, who has to be in this server
function named({ interaction }: CommandContext) {
    const member = interaction.options.getMember("member");
    if (!member) throw new BotError("That person is not in this server.");
    return member;
}

const chatCommands: Command[] = [
    {
        name: "chat",
        description: "Private chats with other members",
        subcommands: [
            {
                name: "start",
                description: "Open a private chat with a member",
                options: [options.user("member", "Who to chat with")],
                run: (context) => context.services.chats.start(context.interaction.member, named(context), context.interaction.channel),
            },
            {
                name: "add",
                description: "Add a member to this chat",
                options: [options.user("member", "Who to add")],
                run: (context) => context.services.chats.add(context.interaction.member, context.interaction.channelId, [named(context)]),
            },
            {
                name: "remove",
                description: "Remove a member from this chat",
                options: [options.user("member", "Who to remove")],
                run: (context) => context.services.chats.remove(context.interaction.member, context.interaction.channelId, [context.interaction.options.getUser("member", true).id]),
            },
            {
                name: "rename",
                description: "Rename this chat",
                options: [options.text("name", "New name", true, { max_length: 90 })],
                run: ({ interaction, services }) => services.chats.rename(interaction.member, interaction.channelId, interaction.options.getString("name", true)),
            },
            { name: "leave", description: "Leave this chat", run: ({ interaction, services }) => services.chats.leave(interaction.member, interaction.channelId) },
            {
                name: "close",
                description: "Close and lock this chat",
                run: async ({ interaction, services }) => {
                    // the reply has to be sent before the thread locks, so it is sent here
                    await services.chats.close(interaction.member, interaction.channelId, (text) => interaction.editReply(card(text, "groups")));
                    return "";
                },
            },
        ],
    },
];

export default chatCommands;
