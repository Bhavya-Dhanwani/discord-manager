// Importing modules
import { ChannelType } from "discord.js";
import BotError from "../core/errors.js";
import toAccessMember from "../core/member.js";
import { hasPermission } from "../core/access.js";
import type { PrivacyFlag } from "../features/profile.service.js";
import type { BoardKey } from "../features/xp.service.js";
import staffBoard from "../features/ticket.stats.js";
import boardCard from "../features/board.card.js";
import { isTicketStaff } from "../features/ticket.access.js";
import { Command, CommandContext, Subcommand, options } from "./command.js";

const optionalUser = [options.user("user", "Member", false)];

// the rank card of the chosen member, or the caller
function card({ interaction, services, config }: CommandContext) {
    const user = interaction.options.getUser("user") ?? interaction.user;
    const staff = hasPermission(toAccessMember(interaction.member), config, "mod.warn");
    return services.profile.card(interaction.guildId, user, interaction.user.id, staff);
}

// gives or takes XP or points
function give(context: CommandContext, kind: "giveXp" | "givePoints") {
    const target = context.interaction.options.getMember("user");
    if (!target || target.user.bot) throw new BotError("Pick a person in this server.");
    if (target.id === context.interaction.user.id && target.id !== context.interaction.guild.ownerId) {
        throw new BotError("You cannot give yourself rewards.");
    }
    return context.services.profile[kind](context.interaction.member, target, context.interaction.options.getInteger("amount", true));
}

// one on/off privacy choice; `allowed` is what the member sees, the stored flag is its opposite
const privacy = (name: string, flag: PrivacyFlag, description: string): Subcommand => ({
    name,
    description,
    options: [options.toggle("allowed", "On or off")],
    run: ({ interaction, services }) =>
        services.profile.setPrivacy(interaction.guildId, interaction.user.id, flag, !interaction.options.getBoolean("allowed", true)),
});

const amount = options.number("amount", "Use a negative number to take away", true, { min_value: -1_000_000, max_value: 1_000_000 });

const levelCommands: Command[] = [
    { name: "rank", description: "See a rank card", isPublic: true, options: optionalUser, run: card },
    {
        name: "leaderboard",
        description: "Most active members and top ticket staff",
        isPublic: true,
        options: [options.text("by", "What to rank (XP if empty)", false, {
            choices: [
                { name: "XP", value: "xp" }, { name: "Messages", value: "messages" },
                { name: "Voice time", value: "voiceMinutes" }, { name: "Ticket staff", value: "tickets" },
            ],
        })],
        run: async ({ interaction, services, config }) => {
            const by = interaction.options.getString("by") ?? "xp";
            if (by === "tickets") {
                if (!isTicketStaff(interaction.member, config)) throw new BotError("Only ticket staff can see the staff leaderboard.");
                const staff = await staffBoard(services.botId, interaction.guildId, 10);
                if (!staff.length) return "Nobody has claimed a ticket yet.";
                return boardCard("Ticket staff", staff.map((item) => ({
                    userId: item.userId,
                    value: `🎫 **${item.claimed}** claimed · ✅ **${item.finished}** finished · ${item.rating ? `⭐ **${item.rating.toFixed(1)}** (${item.reviews})` : "no reviews yet"}`,
                })), interaction.guild.iconURL?.());
            }
            const key = by as BoardKey;
            const top = await services.xp.leaderboard(interaction.guildId, 10, true, key);
            if (!top.length) return "Nothing has been counted yet.";
            const title = { xp: "XP", messages: "Messages", voiceMinutes: "Voice time" }[key];
            const value = (amount: number) => key === "xp" ? `✨ **${amount}** XP` : key === "messages" ? `💬 **${amount}** messages` : `🎙️ **${Math.floor(amount / 60)}h ${amount % 60}m**`;
            return boardCard(title, top.map((item) => ({ userId: item.userId, value: value(item[key]) })), interaction.guild.iconURL?.());
        },
    },
    { name: "daily", description: "Claim your daily XP", isPublic: true, run: ({ interaction, services }) => services.profile.daily(interaction.member) },
    {
        name: "give",
        description: "Give XP, points or a staff review",
        subcommands: [
            { name: "xp", description: "Give or take XP", permission: "xp.manage", options: [options.user("user", "Member"), amount], run: (context) => give(context, "giveXp") },
            { name: "points", description: "Give or take points", permission: "points.manage", options: [options.user("user", "Member"), amount], run: (context) => give(context, "givePoints") },
            {
                name: "review", description: "Review a staff member", permission: "staff.review",
                options: [options.user("user", "Staff member"), options.number("stars", "1 to 5", true, { min_value: 1, max_value: 5 }), options.text("comment", "Your review", true, { max_length: 500 })],
                run: ({ interaction, services }) => {
                    const target = interaction.options.getMember("user");
                    if (!target) throw new BotError("That user is not in this server.");
                    return services.staff.giveReview(interaction.member, target, interaction.options.getInteger("stars", true), interaction.options.getString("comment", true));
                },
            },
        ],
    },
    {
        name: "points",
        description: "See points",
        options: optionalUser,
        run: ({ interaction, services }) => services.profile.points(interaction.guildId, (interaction.options.getUser("user") ?? interaction.user).id),
    },
    {
        name: "profile",
        description: "Member profile cards",
        subcommands: [
            { name: "view", description: "See a profile", isPublic: true, options: optionalUser, run: card },
            {
                name: "makeall",
                description: "Post profiles for members who verified before profiles were on",
                permission: "permissions.manage",
                run: ({ interaction, services }) => services.intros.makeAll(interaction.guild),
            },
            {
                name: "color",
                description: "Change your card colour",
                options: [options.text("color", "Such as #3fb67a", true, { max_length: 7 })],
                run: ({ interaction, services }) => services.profile.setColor(interaction.guildId, interaction.user.id, interaction.options.getString("color", true)),
            },
        ],
    },
    {
        name: "myprofile",
        description: "See and edit your profile; only you see this",
        run: ({ interaction, services }) => services.intros.panel(interaction.member),
    },
    {
        name: "privacy",
        description: "Control what the bot stores and shows about you",
        subcommands: [
            { name: "view", description: "See your choices", run: ({ interaction, services }) => services.profile.privacy(interaction.guildId, interaction.user.id) },
            privacy("xp", "xpOff", "Earn XP or not"),
            privacy("leaderboard", "hideBoard", "Appear on leaderboards or not"),
            privacy("profile", "hideProfile", "Let others see your profile or not"),
            privacy("levelups", "quietLevelUps", "Announce your level ups or not"),
            { name: "export", description: "Get a copy of your data", run: ({ interaction, services }) => services.profile.exportData(interaction.guildId, interaction.user.id) },
            {
                name: "delete",
                description: "Permanently delete your progress",
                options: [options.toggle("confirm", "This cannot be undone")],
                run: ({ interaction, services }) => {
                    if (!interaction.options.getBoolean("confirm", true)) throw new BotError("Nothing was deleted.");
                    return services.intros.remove(interaction.guild, interaction.user.id)
                        .then(() => services.profile.erase(interaction.guildId, interaction.user.id));
                },
            },
        ],
    },
    {
        name: "serverinfo",
        description: "About this server",
        run: async ({ interaction, config }) => {
            const { guild } = interaction;
            const count = (...types: ChannelType[]) => guild.channels.cache.filter((channel) => types.includes(channel.type)).size;
            const on = (value: boolean) => (value ? "on" : "off");
            return [
                `**${guild.name}**`,
                `Created <t:${Math.floor(guild.createdTimestamp / 1000)}:D> · owner <@${guild.ownerId}>`,
                `${guild.memberCount} members · ${guild.roles.cache.size - 1} roles`,
                `${count(ChannelType.GuildText)} text and ${count(ChannelType.GuildVoice)} voice channels`,
                `Anti-nuke ${on(config.security.antiNuke)} · anti-bot ${on(config.security.antiBot)} · anti-raid ${on(config.security.antiRaid)} · raid mode ${on(config.security.raidMode)}`,
            ].join("\n");
        },
    },
];

export default levelCommands;
