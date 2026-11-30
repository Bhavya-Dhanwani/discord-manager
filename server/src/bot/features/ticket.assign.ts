// Importing modules
import { Guild, GuildMember } from "discord.js";
import Ticket from "../../shared/models/ticket.model.js";
import Member from "../../shared/models/member.model.js";

/**
 * Picks the available staff member with the fewest open tickets, or null if nobody is available.
 */
async function pickAssignee(botId: string, guild: Guild, staffRoleIds: string[], openerId: string): Promise<GuildMember | null> {
    if (guild.members.cache.size < guild.memberCount) await guild.members.fetch();
    const staff = [...guild.members.cache.values()].filter((member) =>
        !member.user.bot && member.id !== openerId && staffRoleIds.some((id) => member.roles.cache.has(id)));
    if (!staff.length) return null;

    const ids = staff.map((member) => member.id);
    const [away, open] = await Promise.all([
        Member.find({ botId, guildId: guild.id, userId: { $in: ids }, ticketsAway: true }).distinct("userId"),
        Ticket.find({ botId, guildId: guild.id, status: "open", assigneeId: { $in: ids } }).select("assigneeId").lean(),
    ]);
    const load = (id: string) => open.filter((ticket) => ticket.assigneeId === id).length;

    return staff.filter((member) => !away.includes(member.id)).sort((a, b) => load(a.id) - load(b.id))[0] ?? null;
}

export default pickAssignee;
