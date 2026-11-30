// Importing modules
import { Guild, GuildMember, PermissionFlagsBits } from "discord.js";
import configStore from "../core/config.store.js";
import logEvent from "../core/log.service.js";
import BotError from "../core/errors.js";
import { DANGEROUS_PERMISSIONS } from "./security.rules.js";
import type GateService from "./gate.service.js";
import { WICK_ID } from "../../shared/constants/partners.constants.js";

export type WickFix = "admin" | "allow" | "trust" | "channel" | "button";

export interface WickCheck {
    key: string;
    label: string;
    ok: boolean;
    // what to do about it by hand, where this bot cannot
    help: string;
    // set when this bot can put it right
    fix?: WickFix;
}

/**
 * Wick is set up on its own dashboard and offers no way for another bot to change its settings.
 * This looks after everything around it that lives in Discord and in this bot.
 */
class WickService {
    constructor(private botId: string, private gate: GateService) {}

    private find(guild: Guild) {
        return guild.members.fetch(WICK_ID).catch(() => null) as Promise<GuildMember | null>;
    }

    async status(guild: Guild): Promise<{ present: boolean; checks: WickCheck[] }> {
        const wick = await this.find(guild);
        if (!wick) return { present: false, checks: [] };
        const { security, community } = await configStore.get(this.botId, guild.id);
        const role = wick.roles.highest;
        const mine = guild.members.me!.roles.highest;
        const verified = guild.roles.cache.get(community.verifyRoleId);
        const above = [...guild.roles.cache.values()].filter((item) => item.position > role.position && item.id !== guild.id);
        const admin = wick.permissions.has(PermissionFlagsBits.Administrator);
        const reachable = role.position < mine.position;
        const waiting = security.gate ? guild.roles.cache.get(security.unverifiedRoleId) : undefined;
        const open = [...guild.channels.cache.values()].some((channel) => /verif/i.test(channel.name)
            && (!waiting || ("permissionsFor" in channel && Boolean(channel.permissionsFor(waiting)?.has(PermissionFlagsBits.ViewChannel)))));
        const button = await this.verifyMessage(guild);

        return {
            present: true,
            checks: [
                {
                    key: "admin", label: "Wick has Administrator", ok: admin, fix: !admin && reachable ? "admin" : undefined,
                    help: "Wick's own help asks for Administrator. Give it to Wick's role in Server Settings, or add Wick again with the button here.",
                },
                {
                    key: "top", label: "Wick's role is at the top", ok: !above.length,
                    help: `In Server Settings, Roles, drag ${role.name} to the top, above ${above.map((item) => item.name).slice(0, 4).join(", ") || "every role"}. Discord only lets a person do this.`,
                },
                { key: "allow", label: "Bot protection lets Wick stay", ok: security.allowedBotIds.includes(WICK_ID), fix: "allow", help: "Otherwise this bot removes Wick if it joins again." },
                { key: "trust", label: "This bot's anti-nuke trusts Wick", ok: security.trustedUserIds.includes(WICK_ID), fix: "trust", help: "Otherwise this bot may ban Wick for removing many raiders at once. Trusting it means anti-nuke never stops it." },
                {
                    key: "member", label: `Verified role ${verified ? `(${verified.name}) ` : ""}has no staff powers`, ok: Boolean(verified) && !(verified!.permissions.bitfield & DANGEROUS_PERMISSIONS),
                    help: verified ? "Wick refuses a verified role with dangerous permissions. Remove them on the Roles page." : "Run Set up server with the verification gate, which chooses the role.",
                },
                { key: "channel", label: "Newcomers can see a verification channel", ok: open, fix: waiting ? "channel" : undefined, help: "Wick makes its channel when the first member joins after its setup. Its name should contain “verify”." },
                { key: "button", label: "This bot's own Verify button is removed", ok: !button, fix: "button", help: "It only tells people to use Wick now." },
            ],
        };
    }

    private async verifyMessage(guild: Guild) {
        const { security } = await configStore.get(this.botId, guild.id);
        if (!security.verifyMessageId) return null;
        for (const channel of guild.channels.cache.values()) {
            if (!channel.isTextBased() || !/verif/i.test(channel.name)) continue;
            const found = await channel.messages.fetch(security.verifyMessageId).catch(() => null);
            if (found) return found;
        }
        return null;
    }

    private async list(guild: Guild, field: "allowedBotIds" | "trustedUserIds") {
        const { security } = await configStore.get(this.botId, guild.id);
        await configStore.update(this.botId, guild.id, { security: { ...security, [field]: [...new Set([...security[field], WICK_ID])] } });
    }

    async fix(guild: Guild, what: WickFix, by: string) {
        const wick = await this.find(guild);
        if (!wick) throw new BotError("Wick is not in this server yet.");
        if (what === "admin") {
            const role = wick.roles.highest;
            if (role.position >= guild.members.me!.roles.highest.position) throw new BotError("Wick's role is above mine, so give it Administrator in Discord.");
            await role.setPermissions(role.permissions.add(PermissionFlagsBits.Administrator), `Asked for by ${by}`);
        } else if (what === "allow") await this.list(guild, "allowedBotIds");
        else if (what === "trust") await this.list(guild, "trustedUserIds");
        else if (what === "channel") await this.gate.sync(guild);
        else {
            await (await this.verifyMessage(guild))?.delete();
            const { security } = await configStore.get(this.botId, guild.id);
            await configStore.update(this.botId, guild.id, { security: { ...security, verifyMessageId: "" } });
        }
        await logEvent(this.botId, guild, "security", `${by} updated the Wick setup: ${what}.`);
    }

    // the moment Wick arrives, the safe parts are done without being asked
    async onJoin(member: GuildMember) {
        if (member.id !== WICK_ID) return;
        const { guild } = member;
        await this.list(guild, "allowedBotIds");
        await this.gate.sync(guild);
        await this.fix(guild, "button", "Wick joining");
    }
}

export default WickService;
