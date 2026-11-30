/** Everything Set up server can build, in plain words. */
export const PACKS = [
  { key: "cleanup", title: "Delete Discord's starting channels", hint: "Removes the untouched #general, General voice and their empty categories, so setup builds fresh ones. Their messages are lost. Off unless you switch it on.", off: true },
  { key: "basics", title: "Basic channels", hint: "Welcome, rules, announcements, general, media and bot commands. Turns welcome messages on." },
  { key: "voice", title: "Voice channels", hint: "Lounge, study room and a join-to-create room." },
  { key: "support", title: "Support tickets", hint: "get-support, ticket-alerts and ticket-transcripts." },
  { key: "safety", title: "Staff and jail", hint: "A private mod-logs channel in Logs, the jail channel and the quarantine role, hidden everywhere else." },
  { key: "moderators", title: "Moderator ranks", hint: "Junior, Senior and Head Moderator roles with their permissions, and a Moderation department. Higher ranks review the work of lower ones." },
  { key: "worklogs", title: "Staff worklogs", hint: "A private works-and-review forum: a guide, one post per rank and a Logs post." },
  { key: "lounge", title: "Staff lounge", hint: "Announcements, a lounge, commands, suggestions and a voice room that only staff ranks can see." },
  { key: "startup", title: "Startup message", hint: "A getting started message, posted once in announcements." },
  { key: "clock", title: "Date and member count", hint: "Two channels whose names update themselves." },
  { key: "rules", title: "Rule book", hint: "Posts your rules in #rules. Edit them on the Rules page." },
  { key: "channelEmojis", title: "Channel emojis", hint: "Puts an emoji in front of channel names, such as 🦢｜rules. Names that already have one are kept." },
  { key: "arrange", title: "Tidy up", hint: "Moves these channels into their categories and puts the categories in order. Nothing is deleted." },
  { key: "verification", title: "Verification gate", hint: "New members see only welcome, rules, verify and support until they are verified. Add Wick from the Other bots page and give it the Member role; until then this bot's own button verifies. People already here are not affected." },
] as const;

/** The single channels and roles inside a pack that can be switched off or renamed. */
export const ITEMS: Partial<Record<string, string[]>> = {
  basics: ["welcome", "rules", "announcements", "general", "media", "bot-commands"],
  voice: ["Lounge", "Study Room", "➕ Create your room"],
  safety: ["mod-logs"],
  verification: ["verify", "Unverified"],
  moderators: ["Moderation", "Junior Moderator", "Senior Moderator", "Head Moderator"],
  worklogs: ["works-and-review"],
  lounge: ["staff-announcement", "staff-lounge", "commands", "suggestions-for-sv", "Staff VC"],
};
