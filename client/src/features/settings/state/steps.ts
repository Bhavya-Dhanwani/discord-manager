import type { CommandStep } from "../api/config.types";

interface StepKind {
  label: string;
  /** What the text box is for; none when the action takes no text. */
  text?: string;
  /** What the number is for. */
  amount?: string;
  channel?: "text" | "voice";
  /** Shows or exports form answers. */
  results?: boolean;
  /** Only possible on a member the person using the command chooses. */
  member?: boolean;
}

export const STEP_KINDS: Record<CommandStep["type"], StepKind> = {
  formresults: { label: "Show or export form answers", text: "Form name (empty if you have one form)", amount: "Only this many of the newest (0 for all)", results: true },
  message: { label: "Send a message", text: "Message", channel: "text" },
  dm: { label: "Send them a private message", text: "Message" },
  thread: { label: "Start a thread", text: "Thread name", channel: "text" },
  xp: { label: "Give or take XP", amount: "XP (negative takes it away)" },
  points: { label: "Give or take points", amount: "Points (negative takes them away)" },
  nickname: { label: "Change their nickname", text: "Nickname (empty resets it)" },
  warn: { label: "Warn", text: "Reason", member: true },
  timeout: { label: "Time out", text: "Reason", amount: "Minutes", member: true },
  untimeout: { label: "Remove a timeout", member: true },
  kick: { label: "Kick", text: "Reason", member: true },
  ban: { label: "Ban", text: "Reason", member: true },
  quarantine: { label: "Quarantine", text: "Reason", member: true },
  unquarantine: { label: "Release from quarantine", member: true },
  mute: { label: "Server mute", member: true },
  unmute: { label: "Remove server mute", member: true },
  deafen: { label: "Server deafen", member: true },
  undeafen: { label: "Remove server deafen", member: true },
  disconnect: { label: "Disconnect from voice", member: true },
  move: { label: "Move to a voice channel", channel: "voice", member: true },
  purge: { label: "Delete recent messages", amount: "How many (up to 100)", channel: "text" },
  slowmode: { label: "Set slowmode", amount: "Seconds (0 turns it off)", channel: "text" },
  lock: { label: "Lock a channel", channel: "text" },
  unlock: { label: "Unlock a channel", channel: "text" },
};
