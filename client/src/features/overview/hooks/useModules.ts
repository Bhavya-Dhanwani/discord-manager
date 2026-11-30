import { useConfig } from "@/features/settings/hooks/useConfig";
import type { Config, SectionName } from "@/features/settings/api/config.types";
import { useAction } from "@/shared/hooks/useAction";

export interface Module {
  section: SectionName;
  key: string;
  title: string;
  hint: string;
  path: string;
}

/** The big features that can be switched on and off from the home page. */
export const MODULES: Module[] = [
  { section: "automod", key: "enabled", title: "Auto moderation", hint: "Removes spam, links and bad words.", path: "automod" },
  { section: "security", key: "antiNuke", title: "Anti-nuke", hint: "Stops mass deletes and bans.", path: "security" },
  { section: "security", key: "antiBot", title: "Block unknown bots", hint: "Only bots you allow can join.", path: "security" },
  { section: "security", key: "antiRaid", title: "Anti-raid", hint: "Removes join floods.", path: "security" },
  { section: "voice", key: "enabled", title: "Voice rooms", hint: "Members get their own room.", path: "voice" },
  { section: "xp", key: "enabled", title: "Levels", hint: "XP, ranks and leaderboard.", path: "levels" },
  { section: "tickets", key: "enabled", title: "Tickets", hint: "Private help channels.", path: "tickets" },
  { section: "teams", key: "enabled", title: "Teams", hint: "Members form squads.", path: "teams" },
  { section: "audio", key: "music", title: "Music", hint: "Audio links and soundboard.", path: "audio" },
  { section: "audio", key: "recording", title: "Recording", hint: "Consent based voice recording.", path: "audio" },
];

export function useModules() {
  const config = useConfig();
  const action = useAction();
  return {
    config,
    pending: action.isPending,
    isOn: (config: Config, module: Module) => Boolean(config[module.section][module.key]),
    set: (config: Config, module: Module, on: boolean) => action.mutate({
      method: "put",
      url: "/config",
      body: { [module.section]: { ...config[module.section], [module.key]: on } },
    }),
  };
}
