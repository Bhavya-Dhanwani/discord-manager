// Importing modules
import {
    ActionRowBuilder, ButtonBuilder, ButtonInteraction, ButtonStyle, ChannelType, Client, Guild, GuildMember,
} from "discord.js";
import Team from "../../shared/models/team.model.js";
import Member from "../../shared/models/member.model.js";
import configStore from "../core/config.store.js";
import logEvent from "../core/log.service.js";
import BotError from "../core/errors.js";
import toAccessMember from "../core/member.js";
import { hasPermission } from "../core/access.js";
import SlidingWindow from "../core/window.js";

const answerRow = (teamId: string, kind: "invite" | "request", userId: string) => new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(`team:${kind}:${teamId}:${userId}:yes`).setLabel("Accept").setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId(`team:${kind}:${teamId}:${userId}:no`).setLabel("Decline").setStyle(ButtonStyle.Secondary),
);
const mentions = (ids: string[]) => ids.map((id) => `<@${id}>`).join(" ");
const isDuplicate = (error: unknown) => (error as { code?: number }).code === 11000;

// squads: creating, recruiting, inviting and running them
class TeamService {
    private asks = new SlidingWindow();

    constructor(private botId: string) {}

    private async settings(guildId: string) {
        const { teams } = await configStore.get(this.botId, guildId);
        if (!teams.enabled) throw new BotError("Teams are turned off here.");
        return teams;
    }

    private scope(guildId: string) {
        return { botId: this.botId, guildId };
    }

    private async own(member: GuildMember) {
        const team = await Team.findOne({ ...this.scope(member.guild.id), memberIds: member.id });
        if (!team) throw new BotError("You are not in a team.");
        return team;
    }

    private async led(member: GuildMember) {
        const team = await this.own(member);
        if (team.leaderId !== member.id) throw new BotError("Only the team leader can do that.");
        return team;
    }

    private async named(guildId: string, name: string) {
        const team = await Team.findOne({ ...this.scope(guildId), key: name.trim().toLowerCase() });
        if (!team) throw new BotError("No team has that name.");
        return team;
    }

    private async assertFree(guildId: string, userId: string) {
        if (await Team.exists({ ...this.scope(guildId), memberIds: userId })) throw new BotError("That member is already in a team.");
    }

    // the team's private thread, if threads are set up
    private thread(guild: Guild, threadId: string) {
        const thread = guild.channels.cache.get(threadId);
        return thread?.isThread() ? thread : null;
    }

    async create(member: GuildMember, name: string, description: string) {
        const settings = await this.settings(member.guild.id);
        const clean = name.trim();
        if (!/^[\p{L}\p{N} _.-]{3,32}$/u.test(clean)) throw new BotError("Use 3 to 32 letters, numbers, spaces, dots or dashes.");
        await this.assertFree(member.guild.id, member.id);
        const team = await Team.create({
            ...this.scope(member.guild.id), name: clean, key: clean.toLowerCase(), description, leaderId: member.id, memberIds: [member.id],
        }).catch((error) => { throw isDuplicate(error) ? new BotError("That name is taken.") : error; });

        const channel = member.guild.channels.cache.get(settings.threadChannelId);
        if (channel?.type === ChannelType.GuildText) {
            const thread = await channel.threads.create({ name: clean, type: ChannelType.PrivateThread }).catch(() => null);
            if (thread) {
                await thread.members.add(member.id).catch(() => {});
                await Team.updateOne({ _id: team._id }, { threadId: thread.id });
            }
        }
        await logEvent(this.botId, member.guild, "members", `${member.user.tag} created the team ${clean}.`);
        return `Team **${clean}** created.`;
    }

    async view(member: GuildMember, name: string | null) {
        await this.settings(member.guild.id);
        const team = name ? await this.named(member.guild.id, name) : await this.own(member);
        const inside = team.memberIds.includes(member.id);
        return [
            `**${team.name}** · ${team.recruiting ? "recruiting" : "closed"}`,
            team.description,
            `Leader <@${team.leaderId}>`,
            `Members: ${mentions(team.memberIds)}`,
            inside && team.threadId ? `Thread: <#${team.threadId}>` : "",
        ].filter(Boolean).join("\n").slice(0, 2000);
    }

    async recruiting(guildId: string) {
        const { maxSize } = await this.settings(guildId);
        const teams = await Team.find({ ...this.scope(guildId), recruiting: true, [`memberIds.${maxSize - 1}`]: { $exists: false } }).limit(100).lean();
        const picked = teams.sort(() => Math.random() - 0.5).slice(0, 10);
        return picked.map((team) => `**${team.name}** (${team.memberIds.length}/${maxSize}) ${team.description}`).join("\n").slice(0, 2000) || "No team is looking for members right now.";
    }

    async looking(member: GuildMember, on: boolean) {
        await this.settings(member.guild.id);
        await Member.updateOne({ ...this.scope(member.guild.id), userId: member.id }, { lookingForTeam: on }, { upsert: true });
        return on ? "You are listed as looking for a team." : "You are no longer listed.";
    }

    async findMembers(guildId: string) {
        await this.settings(guildId);
        const found = await Member.find({ ...this.scope(guildId), lookingForTeam: true }).limit(200).lean();
        const taken = new Set((await Team.find(this.scope(guildId)).distinct("memberIds")));
        const free = found.map((item) => item.userId).filter((id) => !taken.has(id)).sort(() => Math.random() - 0.5).slice(0, 10);
        return free.length ? `Looking for a team: ${mentions(free)}` : "Nobody is looking right now.";
    }

    async join(member: GuildMember, name: string) {
        await this.settings(member.guild.id);
        await this.assertFree(member.guild.id, member.id);
        const team = await this.named(member.guild.id, name);
        if (!team.recruiting) throw new BotError("That team is not recruiting.");
        if (this.asks.hit(`${member.guild.id}:${member.id}`, 60_000) > 2) throw new BotError("Wait a minute before asking again.");
        await Team.updateOne({ _id: team._id }, { $addToSet: { requestedIds: member.id } });

        const message = {
            content: `<@${member.id}> asks to join **${team.name}**.`,
            components: [answerRow(team.id, "request", member.id)],
        };
        const thread = this.thread(member.guild, team.threadId);
        const leader = await member.guild.members.fetch(team.leaderId).catch(() => null);
        const sent = thread
            ? await thread.send({ ...message, content: `<@${team.leaderId}> ${message.content}`, allowedMentions: { users: [team.leaderId] } }).then(() => true, () => false)
            : await leader?.send(message).then(() => true, () => false);
        if (!sent) throw new BotError("I could not reach the team leader.");
        return "Your request was sent to the team leader.";
    }

    async invite(member: GuildMember, target: GuildMember) {
        await this.settings(member.guild.id);
        const team = await this.led(member);
        if (target.user.bot) throw new BotError("Bots cannot join teams.");
        await this.assertFree(member.guild.id, target.id);
        await Team.updateOne({ _id: team._id }, { $addToSet: { invitedIds: target.id } });
        const sent = await target.send({
            content: `<@${member.id}> invites you to the team **${team.name}** in **${member.guild.name}**.`,
            components: [answerRow(team.id, "invite", target.id)],
        }).then(() => true, () => false);
        if (!sent) throw new BotError("Their direct messages are closed.");
        return `Invitation sent to <@${target.id}>.`;
    }

    private async removeFromTeam(guild: Guild, teamId: unknown, threadId: string, userId: string) {
        await Team.updateOne({ _id: teamId }, { $pull: { memberIds: userId } });
        await this.thread(guild, threadId)?.members.remove(userId).catch(() => {});
    }

    async leave(member: GuildMember) {
        const team = await this.own(member);
        if (team.leaderId !== member.id) {
            await this.removeFromTeam(member.guild, team._id, team.threadId, member.id);
            return `You left **${team.name}**.`;
        }
        if (team.memberIds.length > 1) throw new BotError("Hand over leadership with /team transfer, or delete the team.");
        return this.remove(member, null);
    }

    async kick(member: GuildMember, target: GuildMember) {
        const team = await this.led(member);
        if (target.id === member.id || !team.memberIds.includes(target.id)) throw new BotError("Pick another member of your team.");
        await this.removeFromTeam(member.guild, team._id, team.threadId, target.id);
        return `Removed <@${target.id}>.`;
    }

    async transfer(member: GuildMember, target: GuildMember) {
        const team = await this.led(member);
        if (target.id === member.id || !team.memberIds.includes(target.id)) throw new BotError("Pick another member of your team.");
        await Team.updateOne({ _id: team._id }, { leaderId: target.id });
        return `<@${target.id}> now leads **${team.name}**.`;
    }

    async edit(member: GuildMember, changes: { description?: string; recruiting?: boolean }) {
        const team = await this.led(member);
        await Team.updateOne({ _id: team._id }, changes);
        return "Team updated.";
    }

    // deletes the caller's team, or any team for staff who name it
    async remove(member: GuildMember, name: string | null) {
        const team = name ? await this.named(member.guild.id, name) : await this.led(member);
        const config = await configStore.get(this.botId, member.guild.id);
        if (team.leaderId !== member.id && !hasPermission(toAccessMember(member), config, "teams.manage")) {
            throw new BotError("Only the team leader or staff can delete it.");
        }
        await this.thread(member.guild, team.threadId)?.delete().catch(() => {});
        await team.deleteOne();
        await logEvent(this.botId, member.guild, "members", `${member.user.tag} deleted the team ${team.name}.`);
        return `Team **${team.name}** deleted.`;
    }

    async tag(member: GuildMember, name: string, message: string) {
        const team = await this.named(member.guild.id, name);
        return { content: `**${team.name}** ${mentions(team.memberIds)}\n${message}`.slice(0, 2000), allowedMentions: { users: team.memberIds.slice(0, 100) } };
    }

    // answers an invitation (by the invited person) or a join request (by the leader)
    async onButton(interaction: ButtonInteraction, client: Client<true>) {
        const [, kind, teamId, userId, answer] = interaction.customId.split(":");
        const team = await Team.findOne({ _id: teamId, botId: this.botId });
        if (!team) throw new BotError("That team no longer exists.");
        if (interaction.user.id !== (kind === "invite" ? userId : team.leaderId)) throw new BotError("This is not for you to answer.");

        const list = kind === "invite" ? "invitedIds" : "requestedIds";
        const { modifiedCount } = await Team.updateOne({ _id: team._id, [list]: userId }, { $pull: { [list]: userId } });
        if (!modifiedCount) throw new BotError("This was already answered.");
        if (answer !== "yes") return "Declined.";

        const { maxSize } = await this.settings(team.guildId);
        const guild = client.guilds.cache.get(team.guildId);
        if (!guild || !(await guild.members.fetch(userId).catch(() => null))) throw new BotError("That member is no longer in the server.");
        // adding only while there is room, in one step so two accepts cannot overfill the team
        const added = await Team.updateOne(
            { _id: team._id, memberIds: { $ne: userId }, [`memberIds.${maxSize - 1}`]: { $exists: false } },
            { $push: { memberIds: userId } },
        ).catch((error) => { throw isDuplicate(error) ? new BotError("That member is already in a team.") : error; });
        if (!added.modifiedCount) throw new BotError("The team is full.");

        await this.thread(guild, team.threadId)?.members.add(userId).catch(() => {});
        await logEvent(this.botId, guild, "members", `<@${userId}> joined the team ${team.name}.`);
        return `Joined **${team.name}**.`;
    }
}

export default TeamService;
