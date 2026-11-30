// Importing modules
import { AuditLogEvent, PermissionFlagsBits } from "discord.js";

// audit log events that can destroy a server when repeated
export const DESTRUCTIVE_EVENTS = new Map<AuditLogEvent, string>([
    [AuditLogEvent.ChannelCreate, "created channels"],
    [AuditLogEvent.ChannelDelete, "deleted channels"],
    [AuditLogEvent.ChannelOverwriteDelete, "removed channel permissions"],
    [AuditLogEvent.RoleCreate, "created roles"],
    [AuditLogEvent.RoleDelete, "deleted roles"],
    [AuditLogEvent.MemberBanAdd, "banned members"],
    [AuditLogEvent.MemberKick, "kicked members"],
    [AuditLogEvent.MemberPrune, "pruned members"],
    [AuditLogEvent.WebhookCreate, "created webhooks"],
    [AuditLogEvent.WebhookDelete, "deleted webhooks"],
    [AuditLogEvent.EmojiDelete, "deleted emojis"],
]);

// permissions that let someone take over a server
export const DANGEROUS_PERMISSIONS =
    PermissionFlagsBits.Administrator
    | PermissionFlagsBits.ManageGuild
    | PermissionFlagsBits.ManageRoles
    | PermissionFlagsBits.ManageChannels
    | PermissionFlagsBits.ManageWebhooks
    | PermissionFlagsBits.BanMembers
    | PermissionFlagsBits.KickMembers
    | PermissionFlagsBits.MentionEveryone;

// whether a role edit handed out a dangerous permission it did not have before
function addsDangerousPermission(before: bigint, after: bigint) {
    return (after & ~before & DANGEROUS_PERMISSIONS) !== 0n;
}

export { addsDangerousPermission };
