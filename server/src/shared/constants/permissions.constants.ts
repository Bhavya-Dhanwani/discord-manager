// the bot's own permission list, assignable to Discord roles or members from the dashboard
export const BOT_PERMISSIONS = {
    "mod.warn": "Warn members and see or remove warnings",
    "mod.ban": "Ban and unban members",
    "mod.kick": "Kick members",
    "mod.timeout": "Time members out",
    "mod.purge": "Bulk delete messages",
    "mod.channels": "Lock or hide channels, block media and set slowmode",
    "mod.quarantine": "Put members in quarantine and release them",
    "security.raidmode": "Turn raid mode on and off",
    "voice.mute": "Server mute and unmute",
    "voice.deafen": "Server deafen and undeafen",
    "voice.disconnect": "Disconnect members from voice",
    "voice.move": "Move members between voice channels, including higher roles",
    "voice.soundboard": "Allow or stop the soundboard for one person in any voice channel",
    "voice.bypass": "Join full or locked voice channels (Discord also lets them move people there)",
    "logs.hidevoice": "Their voice joins, leaves and rooms are not logged",
    "logs.hidechat": "Their edited and deleted messages are not logged",
    "sidebar.manage": "Choose and order the roles shown in the member list",
    "mod.nickname": "Change other members' nicknames",
    "permissions.manage": "Give and take away bot permissions they hold, from Discord",
    "roles.manage": "Give and remove roles below their own",
    "tickets.manage": "Claim tickets and post the ticket button",
    "tickets.bypass": "See and handle every ticket without claiming it",
    "members.report": "Download full reports about members",
    "members.accounts": "Look up old and new accounts",
    "xp.manage": "Give or remove XP",
    "points.manage": "Give or remove points",
    "staff.manage": "Run the staff system: ranks, strikes and promotions",
    "staff.review": "Review the work of lower ranks and give them points",
    "teams.manage": "Ping and delete any team",
    "community.manage": "Post the verification button",
    "forms.view": "See and export form answers",
    "forms.delete": "Delete exported form answers",
    "forms.review": "Approve or reject form answers",
    "audio.record": "Start and stop voice recordings",
    "voice.own": "Control their own temporary voice room",
    "tickets.open": "Open tickets",
    "tickets.transcripts": "Read ticket transcripts",
    "logs.view": "Read the bot's logs",
    "music.play": "Play music and radio",
    "music.sounds": "Play soundboard sounds",
    "messages.reactions": "Remove reactions from messages",
    "levels.view": "Use rank, leaderboard, daily reward and profiles",
    "general.info": "Use server info and custom replies",
    "staff.self": "See their own staff rank and send work for review",
    "teams.use": "Create and join teams",
    "bypass.all": "Full bypass: every bot permission, all tickets, any voice channel, no auto moderation and no activity logs",
    "automod.bypass": "Not affected by auto moderation",
} as const;

export type Permission = keyof typeof BOT_PERMISSIONS;

// ordinary features: open to everyone until the dashboard takes them away
export const EVERYDAY_PERMISSIONS = [
    "voice.own", "tickets.open", "music.play", "music.sounds", "levels.view", "general.info", "staff.self", "teams.use",
] as const satisfies readonly Permission[];

// music and sounds are left to other bots unless the dashboard switches them on
export const DEFAULT_EVERYONE = EVERYDAY_PERMISSIONS.filter((key) => key !== "music.play" && key !== "music.sounds");
export const PERMISSION_KEYS = Object.keys(BOT_PERMISSIONS) as [Permission, ...Permission[]];
