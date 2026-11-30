// Importing modules
import BotError from "../core/errors.js";
import TempRoom from "../../shared/models/tempRoom.model.js";
import listAccounts from "../features/accounts.js";
import { postPanel, VOICE_REGIONS } from "../features/voice.panel.js";
import type { VoiceChannel } from "discord.js";
import type { RoomAction } from "../features/voice.service.js";
import type { TicketAction } from "../features/ticket.service.js";
import { Command, Subcommand, options } from "./command.js";

// one temporary room control
const room = (name: RoomAction, description: string, extra: Subcommand["options"] = []): Subcommand => ({
    name,
    description,
    options: extra,
    run: ({ interaction, services }) => services.voice.control({
        action: name,
        member: interaction.member,
        target: interaction.options.getMember("user"),
        text: interaction.options.getString("text") ?? undefined,
        amount: interaction.options.getInteger("amount") ?? undefined,
        allowed: interaction.options.getBoolean("allowed") ?? undefined,
    }),
});

const ticket = (name: TicketAction, description: string): Subcommand => ({
    name,
    description,
    run: ({ interaction, services }) => services.tickets.setStatus(interaction.guild, interaction.channelId, name, interaction.member),
});

const member = [options.user("user", "Member")];

const communityCommands: Command[] = [
    {
        name: "voice",
        description: "Control your temporary voice room",
        subcommands: [
            room("name", "Rename your room", [options.text("text", "New name", true, { max_length: 100 })]),
            room("status", "Set the room status", [options.text("text", "Status", true, { max_length: 500 })]),
            room("limit", "Limit how many can join", [options.number("amount", "0 removes the limit", true, { min_value: 0, max_value: 99 })]),
            room("lock", "Stop new people joining"),
            room("unlock", "Let people join again"),
            room("hide", "Hide the room"),
            room("unhide", "Show the room"),
            room("chat", "Turn the room chat on or off", [options.toggle("allowed", "Allow chat")]),
            room("trust", "Let someone join even when locked or hidden", member),
            room("untrust", "Remove someone's trust", member),
            room("invite", "Invite someone to your room", member),
            room("region", "Change the voice region", [options.text("text", "Region", true, { choices: VOICE_REGIONS.map((value) => ({ name: value, value })) })]),
            {
                name: "panel",
                description: "Post the room control buttons again",
                run: async ({ interaction, services }) => {
                    const channel = interaction.member.voice.channel;
                    if (!channel || channel.id !== interaction.channelId) throw new BotError("Use this in your room's own chat.");
                    // fails unless this really is a temporary room
                    await services.voice.control({ action: "info", member: interaction.member });
                    if (!await TempRoom.exists({ channelId: channel.id, ownerId: interaction.user.id })) throw new BotError("Only the room owner can do that.");
                    await postPanel(services.botId, channel as VoiceChannel, interaction.user.id);
                    return "Controls posted.";
                },
            },
            room("block", "Block someone from your room", member),
            room("unblock", "Unblock someone", member),
            room("kick", "Disconnect someone from your room", member),
            room("transfer", "Give the room to someone else", member),
            room("soundboard", "Allow or stop the soundboard, for the room or one person", [options.toggle("allowed", "Allow the soundboard"), options.user("user", "Only this person", false)]),
            room("delete", "Delete your room"),
            room("info", "Show who owns this room"),
        ],
    },
    {
        name: "ticket",
        description: "Support tickets",
        subcommands: [
            {
                name: "open",
                description: "Open a ticket",
                options: [options.text("subject", "What it is about", false, { max_length: 200 })],
                run: ({ interaction, services }) => services.tickets.open(interaction.member, interaction.options.getString("subject") ?? ""),
            },
            {
                name: "panel",
                description: "Post the support buttons here and open tickets under this channel",
                permission: "tickets.manage",
                run: async ({ interaction, services }) => {
                    if (!interaction.channel) throw new BotError("Use this in a channel.");
                    await services.tickets.sendPanel(interaction.channel);
                    return "Panel posted.";
                },
            },
            {
                name: "add",
                description: "Add someone to this ticket",
                options: member,
                run: ({ interaction, services }) => {
                    const target = interaction.options.getMember("user");
                    if (!target) throw new BotError("That user is not in this server.");
                    return services.tickets.addMember(interaction.member, interaction.channelId, target);
                },
            },
            ticket("resolve", "Mark this ticket as resolved"),
            ticket("close", "Close this ticket"),
            ticket("reopen", "Reopen this ticket"),
            ticket("delete", "Delete this ticket channel"),
            { name: "claim", description: "Take this ticket", run: ({ interaction, services }) => services.tickets.assign(interaction.member, interaction.channelId, interaction.member) },
            {
                name: "assign",
                description: "Assign or hand this ticket to a staff member",
                options: member,
                run: ({ interaction, services }) => {
                    const target = interaction.options.getMember("user");
                    if (!target) throw new BotError("That user is not in this server.");
                    return services.tickets.assign(interaction.member, interaction.channelId, target);
                },
            },
            { name: "release", description: "Give up this ticket so others can claim it", run: ({ interaction, services }) => services.tickets.assign(interaction.member, interaction.channelId, null) },
            {
                name: "available",
                description: "Choose whether new tickets are given to you",
                options: [options.toggle("available", "Take new tickets")],
                run: ({ interaction, services }) => services.tickets.setAvailable(interaction.member, interaction.options.getBoolean("available", true)),
            },
            { name: "transcript", description: "Save this conversation as a file", run: ({ interaction, services }) => services.tickets.transcript(interaction.member, interaction.channelId) },
        ],
    },
    {
        name: "userreport",
        description: "Download everything about a member as a web page and a PDF",
        permission: "members.report",
        options: [options.user("member", "Who the report is about"), options.text("theme", "Colours of the files (dark if empty)", false, { choices: [{ name: "Dark", value: "dark" }, { name: "White", value: "white" }] })],
        run: ({ interaction, services }) => services.reports.create(interaction.member, interaction.options.getUser("member", true), interaction.options.getString("theme") === "white"),
    },
    {
        name: "accounts",
        description: "Find the oldest or newest Discord accounts here",
        permission: "members.accounts",
        options: [options.text("order", "Which first", true, { choices: [{ name: "Oldest", value: "oldest" }, { name: "Newest", value: "newest" }] })],
        run: async ({ interaction }) => {
            const order = interaction.options.getString("order", true) as "oldest" | "newest";
            const list = await listAccounts(interaction.guild, order, 15);
            return list.map((item) => `<@${item.id}> · created <t:${Math.floor(item.createdAt / 1000)}:D>`).join("\n") || "No members found.";
        },
    },
];

export default communityCommands;
