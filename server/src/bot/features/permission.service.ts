// Importing modules
import { Guild, GuildMember, Role } from "discord.js";
import configStore from "../core/config.store.js";
import logEvent from "../core/log.service.js";
import BotError from "../core/errors.js";
import toAccessMember from "../core/member.js";
import { hasPermission, outranks } from "../core/access.js";
import syncViewers from "./viewers.js";
import type VoiceService from "./voice.service.js";
import { BOT_PERMISSIONS, EVERYDAY_PERMISSIONS, Permission } from "../../shared/constants/permissions.constants.js";
import type { GuildConfig } from "../../shared/schemas/guildConfig.schema.js";

type Key = Permission | `cmd.${string}`;
type Target = { role: Role; member?: undefined } | { member: GuildMember; role?: undefined };

// only the owner and administrators may hand these out, since each leads to all the others
const GUARDED: string[] = ["bypass.all", "permissions.manage"];

/** Giving and taking bot permissions from Discord. */
class PermissionService {
    constructor(private botId: string, private voice: VoiceService) {}

    // every permission this server has, the ones of its own commands included
    async labels(guildId: string): Promise<Record<string, string>> {
        const { commands } = await configStore.get(this.botId, guildId);
        return { ...BOT_PERMISSIONS, ...Object.fromEntries(commands.list.map((item) => [`cmd.${item.name}`, `Use /${item.name}`])) };
    }

    // stops anyone using this to give themselves, or others, more than they have
    private async check(actor: GuildMember, key: string, config: GuildConfig) {
        const labels = await this.labels(actor.guild.id);
        if (!Object.hasOwn(labels, key)) throw new BotError("There is no such permission. Pick one from the list.");
        const access = toAccessMember(actor);
        if (access.isOwner || access.isAdmin) return labels[key];
        if (!hasPermission(access, config, "permissions.manage")) throw new BotError("You cannot manage permissions.");
        if (GUARDED.includes(key)) throw new BotError("Only the server owner or an administrator can change that permission.");
        if (!hasPermission(access, config, key as Key)) throw new BotError("You can only hand out or take away permissions you hold yourself.");
        return labels[key];
    }

    private reach(actor: GuildMember, target: Target) {
        const access = toAccessMember(actor);
        if (access.isOwner || access.isAdmin) return;
        if (target.member) {
            if (!outranks(access, toAccessMember(target.member))) throw new BotError("You can only change members below your highest role.");
        } else if (target.role.position >= access.topRolePosition) {
            throw new BotError("You can only change roles below your highest role.");
        }
    }

    // channels that follow permissions are brought up to date
    private async apply(guild: Guild) {
        await this.voice.syncBypass(guild);
        await syncViewers(this.botId, guild);
    }

    async set(actor: GuildMember, target: Target, key: string, on: boolean) {
        const { guild } = actor;
        if (target.role?.id === guild.id) throw new BotError("Use /permission everyone for everyone.");
        const config = await configStore.get(this.botId, guild.id);
        const label = await this.check(actor, key, config);
        this.reach(actor, target);

        const type = target.role ? "role" as const : "user" as const;
        const targetId = (target.role ?? target.member).id;
        const grant = config.permissions.find((item) => item.type === type && item.targetId === targetId);
        const held = Boolean(grant?.allow.includes(key as Key));
        const name = `<@${type === "role" ? "&" : ""}${targetId}>`;
        if (held === on) return `${name} ${on ? "already has" : "was not given"} **${label}**.`;

        const allow = on ? [...(grant?.allow ?? []), key as Key] : grant!.allow.filter((item) => item !== key);
        const others = config.permissions.filter((item) => item !== grant);
        await configStore.update(this.botId, guild.id, { permissions: allow.length ? [...others, { targetId, type, allow }] : others });
        await this.apply(guild);
        await logEvent(this.botId, guild, "dashboard", `${actor.user.tag} ${on ? "gave" : "took"} "${label}" ${on ? "to" : "from"} ${name}.`);
        return `${on ? "Gave" : "Took away"} **${label}** ${on ? "to" : "from"} ${name}.`;
    }

    // what everyone may do without being given anything
    async setEveryone(actor: GuildMember, key: string, on: boolean) {
        const { guild } = actor;
        const config = await configStore.get(this.botId, guild.id);
        if (!(EVERYDAY_PERMISSIONS as readonly string[]).includes(key)) throw new BotError("Only everyday features can be opened to everyone.");
        const label = await this.check(actor, key, config);
        const everyone = config.everyone.filter((item) => item !== key);
        await configStore.update(this.botId, guild.id, { everyone: on ? [...everyone, key] : everyone });
        await this.apply(guild);
        await logEvent(this.botId, guild, "dashboard", `${actor.user.tag} switched "${label}" ${on ? "on" : "off"} for everyone.`);
        return `**${label}** is now ${on ? "on" : "off"} for everyone.`;
    }

    async list(guild: Guild, target: Target | null) {
        const config = await configStore.get(this.botId, guild.id);
        const labels = await this.labels(guild.id);
        const named = (keys: readonly string[]) => keys.map((key) => `• ${labels[key] ?? key}`).join("\n") || "Nothing.";
        if (!target) return `**Everyone may**\n${named(config.everyone)}`;
        const id = (target.role ?? target.member).id;
        const given = config.permissions.find((item) => item.targetId === id)?.allow ?? [];
        // a member also holds what their roles were given
        const fromRoles = target.member
            ? [...new Set(config.permissions.filter((item) => item.type === "role" && target.member.roles.cache.has(item.targetId)).flatMap((item) => item.allow))]
            : [];
        return [
            `**Given to <@${target.role ? "&" : ""}${id}>**`, named(given),
            ...(fromRoles.length ? ["", "**Through their roles**", named(fromRoles)] : []),
        ].join("\n").slice(0, 4000);
    }
}

export default PermissionService;
