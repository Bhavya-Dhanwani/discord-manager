/** Mirrors the server's guildConfig schema. */
export interface RoleReward {
  level: number;
  roleId: string;
}

export interface Grant {
  targetId: string;
  type: "role" | "user";
  allow: string[];
}

export interface Pair {
  name: string;
  value: string;
}

export interface Department {
  name: string;
  roleIds: string[];
  pointsPerRank: number;
  baseRoleId: string;
}

export interface TicketType {
  label: string;
  emoji: string;
  description: string;
  color: "primary" | "secondary" | "success" | "danger";
}

export interface Question {
  question: string;
  multiple: boolean;
  options: { label: string; roleId: string }[];
}

export interface CommandStep {
  type: "message" | "dm" | "warn" | "timeout" | "untimeout" | "kick" | "ban" | "quarantine" | "unquarantine" | "mute" | "unmute" | "deafen" | "undeafen" | "disconnect" | "move" | "nickname" | "purge" | "slowmode" | "lock" | "unlock" | "thread" | "xp" | "points" | "formresults";
  text: string;
  amount: number;
  channelId: string;
  format: "view" | "csv" | "html";
  roleId: string;
}

export interface CustomCommand {
  name: string;
  description: string;
  title: string;
  reply: string;
  color: string;
  private: boolean;
  channelId: string;
  target: "self" | "member";
  giveRoleIds: string[];
  removeRoleIds: string[];
  toggle: boolean;
  allowedRoleIds: string[];
  allowedUserIds: string[];
  channelIds: string[];
  cooldownSeconds: number;
  input: string;
  steps: CommandStep[];
}

export interface ProfileQuestion {
  label: string;
  hint: string;
  long: boolean;
  required: boolean;
}

export interface RuleSection {
  title: string;
  text: string;
  color: string;
  image: string;
}

export interface FormQuestion {
  minLength: number;
  maxLength: number;
  pattern: string;
  patternMode: "whole" | "part" | "without";
  ignoreCase: boolean;
  patternError: string;
  id: string;
  type: "short" | "long" | "number" | "choice" | "multi" | "dropdown" | "yesno" | "picture";
  label: string;
  hint: string;
  required: boolean;
  options: string[];
}

export interface FormReview {
  approveLabel: string;
  rejectLabel: string;
  reviewerRoleIds: string[];
  askReason: "never" | "reject" | "always";
  notify: boolean;
  approveMessage: string;
  rejectMessage: string;
  removeRoleId: string;
  rejectRoleId: string;
  announceChannelId: string;
  announceMessage: string;
}

export interface Form {
  id: string;
  name: string;
  title: string;
  description: string;
  color: string;
  image: string;
  thumbnail: string;
  buttonLabel: string;
  buttonEmoji: string;
  buttonStyle: "primary" | "secondary" | "success" | "danger";
  links: { label: string; url: string }[];
  channelId: string;
  lockChannel: boolean;
  resultsChannelId: string;
  open: boolean;
  once: boolean;
  allowedRoleIds: string[];
  giveRoleId: string;
  review: boolean;
  reviewing: FormReview;
  thanks: string;
  questions: FormQuestion[];
  messageId: string;
}

export interface ClockChannel {
  id: string;
  template: string;
}

export type SectionValue = RuleSection[] | ClockChannel[] | ProfileQuestion[] | boolean | number | string | string[] | RoleReward[] | Pair[] | Department[] | TicketType[] | Question[] | CustomCommand[] | Form[];
export type Section = Record<string, SectionValue>;

export interface Config {
  forms: Section;
  general: Section;
  automod: Section;
  warnRules: Section;
  security: Section;
  voice: Section;
  xp: Section;
  tickets: Section;
  staff: Section;
  teams: Section;
  community: Section;
  onboarding: Section;
  commands: Section;
  welcome: Section;
  profiles: Section;
  clock: Section;
  rules: Section;
  audio: Section;
  permissions: Grant[];
  everyone: string[];
  setup: { skip: string[]; names: Record<string, string>; startup: string; startupImage: string };
}

export type SectionName = Exclude<keyof Config, "permissions" | "everyone" | "setup">;
