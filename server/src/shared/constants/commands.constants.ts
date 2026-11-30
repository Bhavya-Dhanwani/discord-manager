// what a server's own command can do, besides giving roles and replying
export const STEP_TYPES = [
    "message", "dm", "warn", "timeout", "untimeout", "kick", "ban", "quarantine", "unquarantine",
    "mute", "unmute", "deafen", "undeafen", "disconnect", "move", "nickname",
    "purge", "slowmode", "lock", "unlock", "thread", "xp", "points", "formresults",
] as const;
export type StepType = typeof STEP_TYPES[number];

// everything except a private message: never open to everyone
export const POWERFUL_STEPS = STEP_TYPES.filter((type) => type !== "dm");

// staff actions: saving a command with one needs the right to manage members in the dashboard
export const STAFF_STEPS: readonly StepType[] = STEP_TYPES.filter((type) => !["message", "dm", "thread", "xp", "points"].includes(type));

// steps done to a person, so the command has to ask who
export const MEMBER_STEPS: readonly StepType[] = [
    "warn", "timeout", "untimeout", "kick", "ban", "quarantine", "unquarantine", "mute", "unmute", "deafen", "undeafen", "disconnect", "move",
];
