// Importing modules
import { Guild, GuildMember, Role } from "discord.js";
import logEvent from "../core/log.service.js";
import BotError from "../core/errors.js";
import { DANGEROUS_PERMISSIONS } from "./security.rules.js";

export interface Actor {
    // the member using a command; their own role limits what they may touch
    member?: GuildMember;
    // a dashboard guest without full access may not touch roles with staff powers
    plainOnly?: boolean;
    name: string;
}

/**
 * The member list beside the chat. Discord groups it by the roles marked "shown separately", in the
 * order of the role list, so ordering the list means ordering those roles.
 */
class SidebarService {
    constructor(private botId: string) {}

    // every role, highest first
    private roles(guild: Guild) {
        return [...guild.roles.cache.values()].filter((role) => role.id !== guild.id).sort((a, b) => b.position - a.position || a.id.localeCompare(b.id));
    }

    // why this role is out of reach, or nothing
    private refusal(role: Role, actor: Actor) {
        const { guild } = role;
        if (role.id === guild.id) return "@everyone cannot be changed here.";
        if (role.position >= guild.members.me!.roles.highest.position) return `${role.name} is not below my highest role, so Discord does not let me change it.`;
        const { member } = actor;
        if (member && member.id !== guild.ownerId && role.position >= member.roles.highest.position) return `${role.name} is not below your highest role.`;
        if (actor.plainOnly && role.permissions.bitfield & DANGEROUS_PERMISSIONS) return `${role.name} has staff powers, which needs full access.`;
        return null;
    }

    private guard(role: Role, actor: Actor) {
        const reason = this.refusal(role, actor);
        if (reason) throw new BotError(reason);
    }

    view(guild: Guild, actor: Actor) {
        return this.roles(guild).map((role) => ({
            id: role.id, name: role.name, color: role.hexColor, icon: role.unicodeEmoji ?? "", shown: role.hoist, memberCount: role.members.size,
            changeable: !this.refusal(role, actor),
        }));
    }

    // changes how a group looks: the role's name, colour and the emoji beside it
    async style(guild: Guild, roleId: string, look: { name: string; color: string; icon: string }, actor: Actor) {
        const role = guild.roles.cache.get(roleId);
        if (!role) throw new BotError("That role no longer exists.");
        this.guard(role, actor);
        if (role.managed && look.name !== role.name) throw new BotError("Discord manages this role, so its name cannot change.");
        const iconChanged = look.icon !== (role.unicodeEmoji ?? "");
        if (iconChanged && !guild.features.includes("ROLE_ICONS")) throw new BotError("Role icons need a server with boost level 2.");
        await role.edit({
            name: look.name, colors: { primaryColor: Number.parseInt(look.color.slice(1), 16) },
            ...(iconChanged && { unicodeEmoji: look.icon || null }), reason: `Member list changed by ${actor.name}`,
        });
        await logEvent(this.botId, guild, "server", `${actor.name} changed how the role ${look.name} looks.`);
    }

    // the member list as text, for the command
    summary(guild: Guild) {
        const shown = this.roles(guild).filter((role) => role.hoist);
        const lines = shown.map((role, index) => `**${index + 1}.** <@&${role.id}> · ${role.members.size} member(s)`);
        return ["**Shown separately in the member list, top first**", lines.join("\n") || "No role is shown separately.", "-# Everyone else appears under Online."].join("\n");
    }

    /** Shows or hides roles as groups of their own. Nothing is changed if any of them is out of reach. */
    async setShown(guild: Guild, changes: { roleId: string; shown: boolean }[], actor: Actor) {
        const wanted = changes.flatMap(({ roleId, shown }) => {
            const role = guild.roles.cache.get(roleId);
            if (!role) throw new BotError("A role no longer exists. Reload and try again.");
            if (role.hoist === shown) return [];
            this.guard(role, actor);
            return [{ role, shown }];
        });
        for (const { role, shown } of wanted) await role.setHoist(shown, `Member list changed by ${actor.name}`);
        if (wanted.length) {
            await logEvent(this.botId, guild, "server", `${actor.name} changed the member list: ${wanted.map((item) => `${item.shown ? "shows" : "hides"} ${item.role.name}`).join(", ")}.`);
        }
        return wanted.length;
    }

    /**
     * Puts these roles in this order, top first. They only trade places among themselves, so every
     * other role keeps its position. This changes who outranks whom, so each role has to be in reach.
     */
    async arrange(guild: Guild, orderedIds: string[], actor: Actor) {
        const ordered = orderedIds.map((id) => guild.roles.cache.get(id));
        if (ordered.some((role) => !role) || new Set(orderedIds).size !== orderedIds.length) throw new BotError("The role list changed. Reload and try again.");
        const now = this.roles(guild).filter((role) => orderedIds.includes(role.id));
        const slots = now.map((role) => role.position);
        // only the roles that end up somewhere else need to be within reach
        const moved = (ordered as Role[]).map((role, index) => ({ role, position: slots[index] })).filter((item, index) => now[index].id !== item.role.id);
        if (!moved.length) return false;
        for (const { role } of moved) this.guard(role, actor);
        await guild.roles.setPositions(moved.map((item) => ({ role: item.role.id, position: item.position })));
        await logEvent(this.botId, guild, "server", `${actor.name} reordered the member list: ${(ordered as Role[]).map((role) => role.name).join(" › ")}.`);
        return true;
    }

    // moves one shown role to a place among the shown roles, 1 being the top
    async place(guild: Guild, roleId: string, place: number, actor: Actor) {
        const shown = this.roles(guild).filter((role) => role.hoist).map((role) => role.id);
        if (!shown.includes(roleId)) throw new BotError("That role is not shown separately yet. Use /sidebar show first.");
        const rest = shown.filter((id) => id !== roleId);
        rest.splice(Math.min(Math.max(place, 1), shown.length) - 1, 0, roleId);
        return this.arrange(guild, rest, actor);
    }
}

export default SidebarService;
