// Importing modules
import { GuildMember } from "discord.js";
import BotError from "../core/errors.js";
import { Command, CommandContext, Subcommand, options } from "./command.js";

const user = options.user("user", "Member");
const department = options.text("department", "Department name", true, { max_length: 40 });
const teamName = options.text("name", "Team name", true, { max_length: 32 });

// the picked member, who must still be in the server
function picked({ interaction }: CommandContext): GuildMember {
    const member = interaction.options.getMember("user");
    if (!member) throw new BotError("That user is not in this server.");
    return member;
}

// a staff manager looking at someone else's record
const lookup = (name: string, description: string, run: (context: CommandContext, userId: string) => ReturnType<Subcommand["run"]>): Subcommand => ({
    name,
    description,
    permission: "staff.manage",
    options: [user],
    run: (context) => run(context, context.interaction.options.getUser("user", true).id),
});

const staff: Subcommand[] = [
    { name: "add", description: "Add someone to a department", permission: "staff.manage", options: [user, department], run: (c) => c.services.staff.add(c.interaction.member, picked(c), c.interaction.options.getString("department", true)) },
    { name: "promote", description: "Promote a staff member", permission: "staff.manage", options: [user], run: (c) => c.services.staff.step(c.interaction.member, picked(c), 1) },
    { name: "demote", description: "Demote a staff member", permission: "staff.manage", options: [user], run: (c) => c.services.staff.step(c.interaction.member, picked(c), -1) },
    { name: "transfer", description: "Move someone to another department", permission: "staff.manage", options: [user, department], run: (c) => c.services.staff.transfer(c.interaction.member, picked(c), c.interaction.options.getString("department", true)) },
    { name: "points", description: "Give or take staff points", permission: "staff.review", options: [user, options.number("amount", "Negative takes away", true, { min_value: -100000, max_value: 100000 })], run: (c) => c.services.staff.points(c.interaction.member, picked(c), c.interaction.options.getInteger("amount", true)) },
    { name: "strike", description: "Give a staff strike", permission: "staff.manage", options: [user, options.text("reason", "Why", true, { max_length: 300 })], run: (c) => c.services.staff.strike(c.interaction.member, picked(c), c.interaction.options.getString("reason", true)) },
    lookup("strikes", "See active strikes", (c, userId) => c.services.staff.strikes(c.interaction.guildId, userId)),
    { name: "pardon", description: "Remove a strike", permission: "staff.manage", options: [user, options.number("number", "Strike number", true, { min_value: 1 })], run: (c) => c.services.staff.removeStrike(c.interaction.member, picked(c), c.interaction.options.getInteger("number", true)) },
    { name: "rank", description: "See your staff record", run: (c) => c.services.staff.profile(c.interaction.guildId, c.interaction.user.id) },
    lookup("view", "See someone's staff record", (c, userId) => c.services.staff.profile(c.interaction.guildId, userId)),
    lookup("report", "Full written report", (c, userId) => c.services.staff.report(c.interaction.guildId, userId)),
    { name: "leaderboard", description: "Staff points leaderboard", run: (c) => c.services.staff.leaderboard(c.interaction.guildId) },
    { name: "departments", description: "List departments and ranks", run: (c) => c.services.staff.systems(c.interaction.guildId) },
    {
        name: "work done", description: "Log finished work and send it for review", permission: "staff.self",
        options: [options.text("work", "What you did", true, { max_length: 1000 }), options.text("proof", "A link that shows it", false, { max_length: 300 })],
        run: (c) => c.services.staff.submit(c.interaction.member, "work", c.interaction.options.getString("work", true), c.interaction.options.getString("proof") ?? ""),
    },
    {
        name: "work review", description: "Approve or reject someone's oldest waiting request", permission: "staff.review",
        options: [
            user,
            options.text("decision", "Approve or reject", true, { choices: [{ name: "Approve", value: "approved" }, { name: "Reject", value: "rejected" }] }),
            options.number("points", "Points to award for approved work", false, { min_value: 1, max_value: 1000 }),
            options.text("feedback", "What you want to tell them", false, { max_length: 500 }),
        ],
        run: (c) => c.services.staff.review(c.interaction.member, picked(c), c.interaction.options.getString("decision", true) as "approved" | "rejected",
            c.interaction.options.getInteger("points") ?? undefined, c.interaction.options.getString("feedback") ?? ""),
    },
    { name: "promotion", description: "Ask to be promoted", run: (c) => c.services.staff.submit(c.interaction.member, "promotion") },
];

const team: Subcommand[] = [
    { name: "create", description: "Start a team", options: [teamName, options.text("description", "What it is about", false, { max_length: 200 })], run: (c) => c.services.teams.create(c.interaction.member, c.interaction.options.getString("name", true), c.interaction.options.getString("description") ?? "") },
    { name: "view", description: "See a team", options: [options.text("name", "Team name", false, { max_length: 32 })], run: (c) => c.services.teams.view(c.interaction.member, c.interaction.options.getString("name")) },
    { name: "find", description: "Teams looking for members", run: (c) => c.services.teams.recruiting(c.interaction.guildId) },
    { name: "findmember", description: "People looking for a team", run: (c) => c.services.teams.findMembers(c.interaction.guildId) },
    { name: "looking", description: "List yourself as looking for a team", options: [options.toggle("on", "Looking")], run: (c) => c.services.teams.looking(c.interaction.member, c.interaction.options.getBoolean("on", true)) },
    { name: "join", description: "Ask to join a team", options: [teamName], run: (c) => c.services.teams.join(c.interaction.member, c.interaction.options.getString("name", true)) },
    { name: "invite", description: "Invite someone to your team", options: [user], run: (c) => c.services.teams.invite(c.interaction.member, picked(c)) },
    { name: "kick", description: "Remove someone from your team", options: [user], run: (c) => c.services.teams.kick(c.interaction.member, picked(c)) },
    { name: "transfer", description: "Hand over leadership", options: [user], run: (c) => c.services.teams.transfer(c.interaction.member, picked(c)) },
    { name: "edit", description: "Change description or recruiting", options: [options.text("description", "What it is about", false, { max_length: 200 }), options.toggle("recruiting", "Accept join requests", false)], run: (c) => {
        const description = c.interaction.options.getString("description");
        const recruiting = c.interaction.options.getBoolean("recruiting");
        if (description === null && recruiting === null) throw new BotError("Choose something to change.");
        return c.services.teams.edit(c.interaction.member, { ...(description !== null && { description }), ...(recruiting !== null && { recruiting }) });
    } },
    { name: "leave", description: "Leave your team", run: (c) => c.services.teams.leave(c.interaction.member) },
    { name: "delete", description: "Delete your team", options: [options.text("name", "Staff only: another team", false, { max_length: 32 })], run: (c) => c.services.teams.remove(c.interaction.member, c.interaction.options.getString("name")) },
    { name: "tag", description: "Ping every member of a team", permission: "teams.manage", isPublic: true, options: [teamName, options.text("message", "What to say", true, { max_length: 500 })], run: (c) => c.services.teams.tag(c.interaction.member, c.interaction.options.getString("name", true), c.interaction.options.getString("message", true)) },
];

const groupCommands: Command[] = [
    { name: "staff", description: "Staff ranks, points, strikes and reviews", subcommands: staff },
    { name: "team", description: "Create and run teams", subcommands: team },
];

export default groupCommands;
