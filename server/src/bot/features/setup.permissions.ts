// Importing modules
import { GuildBasedChannel, OverwriteType, PermissionsString } from "discord.js";

type Answers = Partial<Record<PermissionsString, boolean>>;

// what an ordinary member may do across the server: read, write, react, share and talk
export const MEMBER_PERMISSIONS: PermissionsString[] = [
    "ViewChannel", "SendMessages", "SendMessagesInThreads", "CreatePublicThreads", "ReadMessageHistory", "AddReactions", "EmbedLinks",
    "AttachFiles", "UseExternalEmojis", "UseExternalStickers", "UseApplicationCommands", "ChangeNickname", "CreateInstantInvite",
    "SendVoiceMessages", "SendPolls", "Connect", "Speak", "Stream", "UseVAD", "RequestToSpeak",
];

// nobody writes, whichever way they try
const SILENT: Answers = {
    SendMessages: false, SendMessagesInThreads: false, CreatePublicThreads: false, CreatePrivateThreads: false,
    SendVoiceMessages: false, SendPolls: false, UseApplicationCommands: false, MentionEveryone: false, ManageMessages: false,
};

// what @everyone may and may not do in each kind of channel
export const PROFILES = {
    // welcome, rules and announcements: read and react only
    readOnly: { ViewChannel: true, ReadMessageHistory: true, AddReactions: true, ...SILENT },
    chat: {
        ViewChannel: true, ReadMessageHistory: true, SendMessages: true, SendMessagesInThreads: true, CreatePublicThreads: true,
        CreatePrivateThreads: false, AddReactions: true, EmbedLinks: true, AttachFiles: true, UseApplicationCommands: true,
        MentionEveryone: false, ManageMessages: false,
    },
    voice: {
        ViewChannel: true, Connect: true, Speak: true, Stream: true, UseVAD: true, SendMessages: true, ReadMessageHistory: true,
        MentionEveryone: false, MuteMembers: false, DeafenMembers: false, MoveMembers: false,
    },
    // channels that only show a name
    display: { ViewChannel: true, Connect: false, SendMessages: false },
    // the ticket button channel: nothing but the buttons and their own private thread
    support: { ...SILENT, ViewChannel: true, ReadMessageHistory: true, SendMessagesInThreads: true, AddReactions: false },
    hidden: { ViewChannel: false },
    // staff read it; only staff managers are let in to write
    staffNews: { ViewChannel: false, SendMessages: false, SendMessagesInThreads: false, CreatePublicThreads: false },
} satisfies Record<string, Answers>;

export type Profile = keyof typeof PROFILES;

// which kind each channel and category made by setup is
export const CHANNEL_PROFILES: Record<string, Profile> = {
    "welcome": "readOnly", "rules": "readOnly", "verify": "readOnly", "announcements": "readOnly",
    "general": "chat", "media": "chat", "bot-commands": "chat",
    "Lounge": "voice", "Study Room": "voice",
    "get-support": "support", "ticket-alerts": "hidden", "ticket-transcripts": "hidden",
    "mod-logs": "hidden", "jail": "hidden", "works-and-review": "hidden",
    "staff-announcement": "staffNews", "staff-lounge": "hidden", 
    "commands": "hidden", "suggestions-for-sv": "hidden", "Staff VC": "hidden",
};
export const CATEGORY_PROFILES: Record<string, Profile> = {
    "Server info": "display", "Information": "readOnly", "Community": "chat", "Voice": "voice", "Support": "support", "Staff": "hidden", "Logs": "hidden",
};

const BOT: Answers = { ViewChannel: true, SendMessages: true, SendMessagesInThreads: true, ReadMessageHistory: true, EmbedLinks: true, AttachFiles: true };

// sets the answers for @everyone and the bot, leaving every other role and member entry as it is
async function applyProfile(channel: GuildBasedChannel, profile: Profile) {
    if (channel.isThread()) return;
    const { guild } = channel;
    // the bot goes first, so hiding a channel can never lock it out
    await channel.permissionOverwrites.edit(guild.client.user.id, channel.isVoiceBased() ? { ...BOT, Connect: true } : BOT, { type: OverwriteType.Member });
    await channel.permissionOverwrites.edit(guild.roles.everyone.id, PROFILES[profile], { type: OverwriteType.Role });
}

export { applyProfile };
