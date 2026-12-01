import type { SectionName } from "../api/config.types";

export type FieldKind =
  | "toggle" | "number" | "text" | "select" | "textChannel" | "voiceChannel" | "category" | "forumChannel"
  | "image" | "forms" | "ruleSections" | "clockChannels" | "template" | "profileQuestions" | "optionalText" | "color" | "commands" | "role" | "roles" | "channels" | "lines" | "rewards" | "pairs" | "departments" | "textarea" | "giveRoles" | "questions";

export interface FieldSpec {
  key: string;
  kind: FieldKind;
  label: string;
  hint?: string;
  min?: number;
  max?: number;
  choices?: [value: string, label: string][];
  /** Column names of a pairs list. */
  columns?: [name: string, value: string];
}

export interface SectionSpec {
  title: string;
  hint: string;
  fields: FieldSpec[];
}

/** Every settings form, described in plain language. */
export const SECTIONS: Record<SectionName, SectionSpec> = {
  general: {
    title: "General",
    hint: "Basics for this server.",
    fields: [
      { key: "logChannelId", kind: "textChannel", label: "Log channel", hint: "The bot posts everything it does here. Keep it private to staff." },
      { key: "logVoice", kind: "toggle", label: "Log voice joins, leaves and moves", hint: "Tell your members. Exempt people under Bot permissions." },
      { key: "logServer", kind: "toggle", label: "Log server changes", hint: "Channels, roles, member updates, invites and more, with who made them." },
      { key: "logMessages", kind: "toggle", label: "Log edited and deleted messages", hint: "Stores what was written for 90 days, so tell your members. Ticket threads are never logged." },
    ],
  },
  automod: {
    title: "Auto moderation rules",
    hint: "Messages that break these rules are removed automatically.",
    fields: [
      { key: "enabled", kind: "toggle", label: "Turn on auto moderation" },
      { key: "bannedWords", kind: "lines", label: "Banned words and phrases", hint: "One per line." },
      { key: "blockInvites", kind: "toggle", label: "Block invites to other servers" },
      { key: "blockLinks", kind: "toggle", label: "Block all links" },
      { key: "maxMentions", kind: "number", label: "Most mentions allowed in one message", hint: "0 means no limit.", min: 0, max: 50 },
      { key: "spamMessages", kind: "number", label: "Spam: messages allowed", hint: "0 turns spam protection off.", min: 0, max: 50 },
      { key: "spamSeconds", kind: "number", label: "Spam: within this many seconds", min: 1, max: 60 },
      { key: "capsPercent", kind: "number", label: "Block shouting above this percent of capitals", hint: "0 turns it off.", min: 0, max: 100 },
      { key: "action", kind: "select", label: "What happens besides removing the message", choices: [["delete", "Nothing more"], ["warn", "Warn the member"], ["timeout", "Time the member out"]] },
      { key: "timeoutMinutes", kind: "number", label: "Timeout length in minutes", min: 1, max: 40320 },
      { key: "exemptRoleIds", kind: "roles", label: "Roles these rules skip" },
      { key: "exemptChannelIds", kind: "channels", label: "Channels these rules skip" },
    ],
  },
  warnRules: {
    title: "Too many warnings",
    hint: "What happens automatically when warnings add up. 0 turns a step off.",
    fields: [
      { key: "timeoutAt", kind: "number", label: "Time out at this many warnings", min: 0, max: 100 },
      { key: "timeoutMinutes", kind: "number", label: "Timeout length in minutes", min: 1, max: 40320 },
      { key: "kickAt", kind: "number", label: "Kick at this many warnings", min: 0, max: 100 },
      { key: "banAt", kind: "number", label: "Ban at this many warnings", min: 0, max: 100 },
    ],
  },
  security: {
    title: "Server protection",
    hint: "The bot's role must be at the top of your role list for this to work on everyone.",
    fields: [
      { key: "jailChannelId", kind: "textChannel", label: "Jail channel", hint: "The only channel quarantined members see. Empty: the bot creates #jail." },
      { key: "raidMode", kind: "toggle", label: "Raid mode (emergency)", hint: "Removes everyone who joins while this is on." },
      { key: "antiNuke", kind: "toggle", label: "Anti-nuke", hint: "Stops anyone who deletes channels or roles, bans or kicks too many people too quickly." },
      { key: "nukeLimit", kind: "number", label: "Risky actions allowed", min: 1, max: 50 },
      { key: "nukeSeconds", kind: "number", label: "Within this many seconds", min: 5, max: 600 },
      { key: "punishment", kind: "select", label: "What to do with the attacker", hint: "Attacking bots are always banned.", choices: [["strip", "Remove all their roles"], ["kick", "Kick them"], ["ban", "Ban them"]] },
      { key: "trustedUserIds", kind: "lines", label: "Trusted user IDs", hint: "One per line. The server owner is always trusted." },
      { key: "antiBot", kind: "toggle", label: "Block unknown bots", hint: "Any bot not listed below is removed as soon as it joins." },
      { key: "allowedBotIds", kind: "lines", label: "Allowed bot IDs", hint: "Add a bot here before inviting it." },
      { key: "minAccountAgeDays", kind: "number", label: "Remove accounts younger than (days)", hint: "0 turns it off.", min: 0, max: 365 },
      { key: "antiRaid", kind: "toggle", label: "Anti-raid", hint: "Removes newcomers when too many join at once." },
      { key: "raidJoins", kind: "number", label: "Joins allowed", min: 3, max: 100 },
      { key: "raidSeconds", kind: "number", label: "Within this many seconds", min: 5, max: 600 },
      { key: "altAlerts", kind: "toggle", label: "Warn staff about possible alt accounts", hint: "Posted to the log channel when a new member looks like someone known." },
      { key: "quarantineRoleId", kind: "role", label: "Quarantine role", hint: "Leave empty and the bot creates one the first time you use it." },
      { key: "gate", kind: "toggle", label: "Hold newcomers until verified", hint: "Needs the role made by Set up server. Switching it off lets everyone waiting in." },
      { key: "openChannelIds", kind: "channels", label: "Channels newcomers can see", hint: "Channels with “verify” in their name are always open." },
    ],
  },
  voice: {
    title: "Temporary voice rooms",
    hint: "Joining the starter channel creates a room owned by that member. It disappears when empty.",
    fields: [
      { key: "enabled", kind: "toggle", label: "Turn on temporary rooms" },
      { key: "hubChannelId", kind: "voiceChannel", label: "Starter channel" },
      { key: "categoryId", kind: "category", label: "Create rooms in", hint: "Leave empty to use the starter channel's category." },
      { key: "nameTemplate", kind: "text", label: "Room name", hint: "{user} becomes the member's name." },
      { key: "userLimit", kind: "number", label: "Starting member limit", hint: "0 means no limit.", min: 0, max: 99 },
      { key: "panelTitle", kind: "text", label: "Room panel title" },
      { key: "panelText", kind: "optionalText", label: "Room panel text", max: 500 },
      { key: "panelColor", kind: "color", label: "Room panel colour" },
      { key: "panelImage", kind: "image", label: "Room panel picture", hint: "Replaces the picture that explains the buttons. Leave empty to keep it. New rooms and the next button press use it." },
    ],
  },
  xp: {
    title: "Level settings",
    hint: "Members earn XP by chatting and talking in voice.",
    fields: [
      { key: "enabled", kind: "toggle", label: "Turn on levels" },
      { key: "messageXp", kind: "number", label: "XP per message", min: 0, max: 1000 },
      { key: "cooldownSeconds", kind: "number", label: "Seconds between rewarded messages", min: 0, max: 3600 },
      { key: "voiceXpPerMinute", kind: "number", label: "XP per voice minute", hint: "Only when at least two people are listening.", min: 0, max: 1000 },
      { key: "dailyXp", kind: "number", label: "Daily reward XP", hint: "Claimed with /daily. Grows over a 7 day streak.", min: 0, max: 10000 },
      { key: "announceChannelId", kind: "textChannel", label: "Announce level ups in", hint: "Empty means the channel where it happened." },
      { key: "ignoredChannelIds", kind: "channels", label: "Channels that give no XP" },
      { key: "roleRewards", kind: "rewards", label: "Role rewards" },
    ],
  },
  tickets: {
    title: "Ticket settings",
    hint: "Tickets are private threads between a member and the staff member who claims them.",
    fields: [
      { key: "enabled", kind: "toggle", label: "Turn on tickets" },
      { key: "channelId", kind: "textChannel", label: "Support channel", hint: "Ticket threads open under it. Leave empty and the bot creates one." },
      { key: "categoryId", kind: "category", label: "Create the bot's ticket channels in" },
      { key: "staffRoleIds", kind: "roles", label: "Staff roles", hint: "They see ticket alerts and can claim. Only the claimer can open the ticket." },
      { key: "alertChannelId", kind: "textChannel", label: "Ticket alerts channel", hint: "Every ticket is listed here to be claimed. Leave empty and the bot creates one." },
      { key: "maxOpen", kind: "number", label: "Open tickets allowed per member", min: 1, max: 10 },
      { key: "transcriptChannelId", kind: "textChannel", label: "Transcript channel", hint: "Closed and deleted tickets are saved here. Only people with ticket bypass or the read transcripts permission can read it. Leave empty and the bot creates one." },
      { key: "notify", kind: "toggle", label: "Ping on every message", hint: "Each message in a ticket pings the other side: the person who opened it and whoever claimed it." },
      { key: "autoCloseHours", kind: "number", label: "Close quiet tickets after this many hours", hint: "No messages for this long closes the ticket. 0 turns it off.", min: 0, max: 168 },
      { key: "autoCloseWarnMinutes", kind: "number", label: "Warn this many minutes before", hint: "A warning with a Keep it open button is posted in the ticket.", min: 5, max: 720 },
      { key: "unratedDeleteMinutes", kind: "number", label: "Delete unrated tickets after this many minutes", hint: "A rated ticket is deleted after one minute. The transcript is saved first.", min: 1, max: 1440 },
      { key: "autoAssign", kind: "toggle", label: "Assign new tickets automatically", hint: "Goes to the available staff member with the fewest open tickets." },
      { key: "transcripts", kind: "toggle", label: "Save the conversation when a ticket closes" },
    ],
  },
  staff: {
    title: "Staff setup",
    hint: "Each department is a ladder of roles. The bot's role must be above them.",
    fields: [
      { key: "workForumId", kind: "forumChannel", label: "Worklog forum", hint: "One post per department for submitted work and reviews, plus a Logs post. Server setup makes it." },
      { key: "reviewChannelId", kind: "textChannel", label: "Review channel", hint: "Used for requests when there is no worklog forum." },
      { key: "workPoints", kind: "number", label: "Points for approved work", min: 1, max: 1000 },
      { key: "departments", kind: "departments", label: "Departments" },
    ],
  },
  teams: {
    title: "Team settings",
    hint: "Each member can be in one team.",
    fields: [
      { key: "enabled", kind: "toggle", label: "Turn on teams" },
      { key: "maxSize", kind: "number", label: "Most members per team", min: 2, max: 50 },
      { key: "threadChannelId", kind: "textChannel", label: "Create private team threads in", hint: "Leave empty for no threads." },
    ],
  },
  community: {
    title: "Commands and verification",
    hint: "Custom replies work as /tag name, or with the prefix, such as !rules.",
    fields: [
      { key: "prefix", kind: "text", label: "Text command prefix", hint: "Also enables rank, daily and lb, such as !rank." },
      { key: "customCommands", kind: "pairs", label: "Custom replies", columns: ["Name", "Reply"] },
      { key: "verifyRoleId", kind: "role", label: "Verification role", hint: "Must not have staff powers." },
      { key: "verifyText", kind: "textarea", label: "Verification message", max: 1000 },
      { key: "verifyImage", kind: "image", label: "Verification picture", hint: "Post the button again after changing it." },
    ],
  },
  onboarding: {
    title: "Welcome and set-up",
    hint: "New members are greeted, read your rules and pick their roles.",
    fields: [
      { key: "enabled", kind: "toggle", label: "Turn on onboarding" },
      { key: "channelId", kind: "textChannel", label: "Welcome channel", hint: "Leave empty and the bot creates #welcome." },
      { key: "title", kind: "text", label: "Greeting title", hint: "{server} becomes your server's name." },
      { key: "message", kind: "textarea", label: "Greeting message", hint: "{user} mentions the new member.", max: 1500 },
      { key: "rules", kind: "textarea", label: "Rules", hint: "Shown during set-up with an agree button. Leave empty to skip.", max: 2000 },
      { key: "autoRoleIds", kind: "giveRoles", label: "Roles given on joining" },
      { key: "memberRoleId", kind: "role", label: "Role given after finishing", hint: "Use it to open the rest of the server. Roles with staff powers are never given." },
      { key: "questions", kind: "questions", label: "Questions", hint: "Up to 4. Each answer gives a role." },
    ],
  },
  welcome: {
    title: "Welcome message",
    hint: "Write it your way. {user} mentions them, {name}, {server} and {count} are filled in.",
    fields: [
      { key: "enabled", kind: "toggle", label: "Greet new members" },
      { key: "channelId", kind: "textChannel", label: "Channel", hint: "Empty uses your server's system channel." },
      { key: "templateId", kind: "template", label: "Use a Workspace design", hint: "Save a message in Workspace, then pick it here to use its cards and buttons. The text fields below are then ignored." },
      { key: "content", kind: "optionalText", label: "Text above the card", max: 500 },
      { key: "title", kind: "optionalText", label: "Title", max: 200 },
      { key: "message", kind: "textarea", label: "Message", max: 2000 },
      { key: "color", kind: "color", label: "Colour" },
      { key: "layout", kind: "select", label: "Layout", hint: "The guide walks newcomers through verifying, with buttons. A workspace design replaces either.", choices: [["guide", "Step by step guide"], ["simple", "One simple card"]] },
      { key: "image", kind: "select", label: "Picture", choices: [["card", "Welcome card"], ["link", "My own image"], ["none", "No picture"]] },
      { key: "imageUrl", kind: "image", label: "My own picture", hint: "Used when Picture is set to My own image." },
      { key: "showAvatar", kind: "toggle", label: "Show their avatar in the corner" },
      { key: "showCount", kind: "toggle", label: "Show the member count", hint: "Added to welcome and goodbye messages. You can also write {count} in any text." },
      { key: "footer", kind: "optionalText", label: "Footer", max: 200 },
      { key: "dmEnabled", kind: "toggle", label: "Also send a private message" },
      { key: "dmMessage", kind: "textarea", label: "Private message", max: 2000 },
      { key: "goodbyeEnabled", kind: "toggle", label: "Post a goodbye when someone leaves" },
      { key: "goodbyeChannelId", kind: "textChannel", label: "Goodbye channel" },
      { key: "goodbyeMessage", kind: "textarea", label: "Goodbye message", max: 1000 },
    ],
  },
  profiles: {
    title: "Member profiles",
    hint: "A profile is made when a member verifies. They type !profile to see it, and only they can edit it.",
    fields: [
      { key: "enabled", kind: "toggle", label: "Turn on profiles" },
      { key: "channelId", kind: "forumChannel", label: "Post profile cards in", hint: "A forum gives each member a post. Banners need this. Leave empty to keep cards out of channels." },
      { key: "roleId", kind: "role", label: "Role given for making a profile" },
      { key: "title", kind: "text", label: "Card title", hint: "{name} is filled in." },
      { key: "chat", kind: "toggle", label: "Private chats", hint: "The Start chat button on profiles and the /chat command. Each chat is a private thread." },
      { key: "chatChannelId", kind: "textChannel", label: "Make private chats in", hint: "Empty uses the channel where the chat is started." },
      { key: "chatAdd", kind: "select", label: "Who may add people to a chat", choices: [["everyone", "Anyone in the chat"], ["starter", "Only who started it"]] },
      { key: "chatMax", kind: "number", label: "Most people in one chat", min: 2, max: 50 },
      { key: "color", kind: "color", label: "Card colour" },
      { key: "questions", kind: "profileQuestions", label: "Questions", hint: "Up to 5." },
    ],
  },
  clock: {
    title: "Clock channels",
    hint: "Channels showing the time, date and member count. Create them with Set up server. Names refresh every 10 minutes.",
    fields: [
      { key: "enabled", kind: "toggle", label: "Keep clock channels up to date" },
      { key: "timezone", kind: "text", label: "Time zone", hint: "Such as Asia/Kolkata or UTC." },
      { key: "channels", kind: "clockChannels", label: "Channel names", hint: "{date} and {members} update themselves." },
    ],
  },
  rules: {
    title: "Rule book",
    hint: "{server}, {count} and {support} are filled in. :name: becomes your server emoji of that name.",
    fields: [
      { key: "title", kind: "text", label: "Heading" },
      { key: "intro", kind: "textarea", label: "Introduction", max: 2000 },
      { key: "color", kind: "color", label: "Main colour" },
      { key: "image", kind: "image", label: "Picture on the first card" },
      { key: "sections", kind: "ruleSections", label: "Sections", hint: "One card each, up to 12." },
      { key: "footer", kind: "textarea", label: "Closing note", max: 1500 },
    ],
  },
  forms: {
    title: "Your forms",
    hint: "Save first, then post a form below.",
    fields: [{ key: "list", kind: "forms", label: "Forms", hint: "Up to 20 forms with up to 20 questions each." }],
  },
  commands: {
    title: "Your slash commands",
    hint: "Each one appears in Discord as soon as you save.",
    fields: [{ key: "list", kind: "commands", label: "Commands", hint: "Up to 25. Roles with staff powers are never given." }],
  },
  audio: {
    title: "Audio",
    hint: "Only direct audio links and radio streams play. Music and recording can be switched on only by the platform owner, on their own bots.",
    fields: [
      { key: "music", kind: "toggle", label: "Turn on music and soundboard" },
      { key: "recording", kind: "toggle", label: "Turn on voice recording", hint: "Only people who agree are recorded. Check the law where your members live." },
      { key: "sounds", kind: "pairs", label: "Soundboard", columns: ["Name", "Direct audio link"] },
    ],
  },
};
