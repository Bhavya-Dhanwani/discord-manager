import type { Bot, DatabaseKind } from "../api/bots.api";

export const DATABASES: Record<DatabaseKind, { title: string; host: (bot: Bot) => string; about: string; leave: string }> = {
  log: {
    title: "Log database",
    host: (bot) => bot.logDatabase,
    about: "Keep this bot's activity log in your own MongoDB. Entries already stored are not moved, so export them first if you need them.",
    leave: "Stop using this database? Entries already in it stay there and are no longer shown here.",
  },
  forms: {
    title: "Forms database",
    host: (bot) => bot.formsDatabase,
    about: "Keep the answers to all of this bot's forms in your own MongoDB. Answers already stored move with it.",
    leave: "Stop using this database? Its form answers move back here.",
  },
};
