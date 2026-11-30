/**
 * Public bots people often add. Ids come from public bot listings, so the page asks the owner to
 * check the name on Discord's own screen. Permissions are only what each kind of bot needs.
 */
const SEE_AND_TALK = [10n, 11n, 14n, 15n, 16n, 6n, 18n];
const bits = (...extra: bigint[]) => [...SEE_AND_TALK, ...extra].reduce((all, bit) => all | (1n << bit), 0n).toString();

export const WICK = { name: "Wick", kind: "Security and verification", hint: "Verification, anti-nuke and anti-raid. Its help asks for Administrator, which the Add button requests.", id: "536991182035746816", page: "https://top.gg/bot/536991182035746816", permissions: "8" };

/** What is typed in Discord or set on Wick's dashboard, since no other bot can set it. */
export const WICK_STEPS: [step: string, command: string][] = [
  ["Start Wick's setup", "w!setup"],
  ["Make Member the role Wick gives to verified people", "w!statics @Member ?add 5"],
  ["Turn Wick's verification on", "w!verification 1 ?on"],
  ["On Wick's dashboard, whitelist this bot so its setup and clean-up are not stopped", ""],
];

export const SAPPHIRE = { name: "Sapphire", kind: "Logs and moderation", hint: "Detailed logs, set up on its own dashboard.", id: "678344927997853742", page: "https://top.gg/bot/678344927997853742", permissions: bits(1n, 2n, 4n, 7n, 13n, 28n, 29n, 40n) };

/** Kinds of log that can be left to another bot. */
export const LOG_KINDS: [key: string, label: string][] = [
  ["server", "Channel, role and server changes"], ["members", "Joins, leaves and member changes"], ["messages", "Edited and deleted messages"],
  ["voice", "Voice joins and leaves"], ["moderation", "Moderation actions"], ["security", "Security alerts"], ["dashboard", "Dashboard changes"],
];

export const CATALOG = [
  { name: "Funky", kind: "Music", hint: "Free music bot.", id: "1281872745113587752", page: "https://top.gg/bot/1281872745113587752", permissions: bits(20n, 21n) },
  { name: "Eruptor", kind: "Music", hint: "Free music bot.", id: "946749028312416327", page: "https://top.gg/bot/946749028312416327", permissions: bits(20n, 21n) },
  { name: "StickyBot", kind: "Sticky messages", hint: "Keeps a message at the bottom of a channel.", id: "628400349979344919", page: "https://top.gg/bot/628400349979344919", permissions: bits(13n) },
];

export const OTHER_PERMISSIONS = bits();

export const LINKS = [
  { name: "emoji.gg", hint: "Emoji library with its own bot.", url: "https://emoji.gg" },
];
