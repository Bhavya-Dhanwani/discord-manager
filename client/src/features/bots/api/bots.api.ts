import { get, send } from "@/shared/api/axiosClient";

export interface Bot {
  id: string;
  name: string;
  avatarUrl: string | null;
  status: "online" | "offline" | "starting" | "error";
  error?: string;
  inviteUrl: string;
  /** False for a bot someone else shared with you. */
  owner: boolean;
  /** Host of the bot's own log database; empty when logs are stored here. */
  logDatabase: string;
  /** The same for form answers. */
  formsDatabase: string;
  /** Form answers kept here that are in no export yet. */
  unexportedAnswers: number;
}

export interface Server {
  id: string;
  name: string;
  iconUrl: string | null;
  memberCount: number;
}

export const fetchBots = () => get<{ bots: Bot[] }>("/bots");
export const fetchServers = (botId: string) => get<{ guilds: Server[] }>(`/bots/${botId}/guilds`);
export const addBot = (token: string) => send("post", "/bots", { token });
export const powerBot = (botId: string, state: "start" | "stop") => send("post", `/bots/${botId}/${state}`);
export type DatabaseKind = "log" | "forms";
export const saveDatabase = (botId: string, kind: DatabaseKind, url: string) => send("put", `/bots/${botId}/${kind}-database`, { url });
export const removeBot = (botId: string) => send("delete", `/bots/${botId}`);
