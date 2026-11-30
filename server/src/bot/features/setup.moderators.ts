// Importing modules
import { Guild, PermissionsString } from "discord.js";
import type { Permission } from "../../shared/constants/permissions.constants.js";

export interface Rank {
    key: string;
    color: number;
    discord: PermissionsString[];
    bot: Permission[];
}

const JUNIOR: Rank = {
    key: "Junior Moderator", color: 0x2dc7d9,
    discord: ["ModerateMembers", "ManageMessages"],
    bot: ["mod.warn", "mod.timeout", "mod.purge", "messages.reactions", "tickets.manage"],
};
const SENIOR: Rank = {
    key: "Senior Moderator", color: 0x5b66f4,
    discord: [...JUNIOR.discord, "KickMembers", "MuteMembers", "DeafenMembers", "MoveMembers", "ManageNicknames", "ManageThreads"],
    bot: [...JUNIOR.bot, "mod.kick", "mod.quarantine", "mod.channels", "voice.mute", "voice.deafen", "voice.disconnect", "voice.move", "voice.soundboard", "mod.nickname", "staff.review"],
};
const HEAD: Rank = {
    key: "Head Moderator", color: 0xf0655d,
    discord: [...SENIOR.discord, "BanMembers", "ViewAuditLog"],
    bot: [...SENIOR.bot, "mod.ban", "security.raidmode", "staff.manage", "tickets.bypass", "tickets.transcripts", "logs.view", "members.report", "members.accounts"],
};

// lowest first; none of them ever gets Administrator, or power over roles and channels
export const MODERATOR_RANKS = [JUNIOR, SENIOR, HEAD];

/**
 * Makes or reuses the three moderator roles and stacks them under the bot. A role that merely shares
 * the name is only taken over when nobody holds it, so setup never hands power to existing people.
 */
async function moderatorRoles(guild: Guild, ranks: Rank[], nameOf: (key: string) => string, known: string[], created: string[]) {
    const made: { id: string; rank: Rank }[] = [];
    for (const rank of ranks) {
        const name = nameOf(rank.key);
        let role = guild.roles.cache.find((item) => item.name.toLowerCase() === name.toLowerCase() && item.editable && !item.managed
            && (known.includes(item.id) || !item.members.size));
        if (!role) {
            role = await guild.roles.create({ name, colors: { primaryColor: rank.color }, hoist: true, permissions: rank.discord, reason: "Server setup" });
            created.push(`${name} role`);
        } else if (!known.includes(role.id)) await role.setPermissions(rank.discord, "Server setup");
        // each rank is placed just under the bot, which pushes the one before it down
        const top = (guild.members.me?.roles.highest.position ?? 1) - 1;
        if (top > 0) await role.setPosition(top).catch(() => {});
        made.push({ id: role.id, rank });
    }
    return made;
}

export default moderatorRoles;
