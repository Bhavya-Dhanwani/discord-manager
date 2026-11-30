import { get, send } from "@/shared/api/axiosClient";

export type Level = "view" | "manage";

export interface Rights {
  full: boolean;
  areas: Record<string, Level>;
  guildIds: string[];
}

export interface Person extends Rights {
  id: string;
  email: string;
  accepted: boolean;
}

export const NO_RIGHTS: Rights = { full: false, areas: {}, guildIds: [] };

export const fetchAccess = (botId: string) => get<{ areas: Record<string, string>; people: Person[] }>(`/bots/${botId}/access`);
export const invitePerson = (botId: string, body: Rights & { email: string }) => send<{ token: string }>("post", `/bots/${botId}/access`, body);
export const saveAccess = (botId: string, id: string, body: Rights) => send("patch", `/bots/${botId}/access/${id}`, body);
export const renewLink = (botId: string, id: string) => send<{ token: string }>("post", `/bots/${botId}/access/${id}/link`);
export const removePerson = (botId: string, id: string) => send("delete", `/bots/${botId}/access/${id}`);
export const acceptInvite = (token: string) => send("post", "/bots/invites/accept", { token });
