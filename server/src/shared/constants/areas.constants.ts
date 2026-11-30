// the parts of the dashboard an invited person can be given
const AREAS = {
    server: "Server settings and assets",
    members: "Members and moderation actions",
    roles: "Roles",
    channels: "Channels",
    permissions: "Bot permissions",
    safety: "Auto moderation, protection and warnings",
    community: "Onboarding, voice, levels, staff, teams, commands and music",
    tickets: "Tickets",
    transcripts: "Read ticket transcripts",
    messages: "Message workspace, webhooks and connections",
    activity: "Activity log",
    settings: "General settings",
} as const;

export type Area = keyof typeof AREAS;
export type Level = "view" | "manage";
export const AREA_KEYS = Object.keys(AREAS) as [Area, ...Area[]];

// which area each settings section belongs to
const SECTION_AREAS: Record<string, Area> = {
    general: "settings", automod: "safety", warnRules: "safety", security: "safety", voice: "community", xp: "community",
    staff: "community", teams: "community", community: "community", onboarding: "community", commands: "community",
    audio: "community", welcome: "community", profiles: "community", clock: "settings", rules: "community", forms: "community", tickets: "tickets", permissions: "permissions", everyone: "permissions", setup: "server",
};

// what the signed-in person may do with one bot
export interface Access {
    owner: boolean;
    full: boolean;
    areas: Partial<Record<Area, Level>>;
    // empty means every server of the bot
    guildIds: string[];
}

const allows = (access: Access, area: Area, level: Level) =>
    access.full || access.areas[area] === "manage" || (level === "view" && access.areas[area] === "view");

export { AREAS, SECTION_AREAS, allows };
