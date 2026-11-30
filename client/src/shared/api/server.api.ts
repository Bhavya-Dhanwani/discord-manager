import { get } from "./axiosClient";

export interface RoleOption {
  id: string;
  name: string;
  color: string;
  assignable: boolean;
}

export interface ChannelOption {
  id: string;
  name: string;
  parentId: string | null;
  type: "text" | "voice" | "category" | "forum";
}

export interface LogEntry {
  _id: string;
  category: string;
  message: string;
  createdAt: string;
}

export interface Access {
  owner: boolean;
  full: boolean;
  areas: Record<string, "view" | "manage">;
}

export interface Overview {
  access: Access;
  name: string;
  iconUrl: string | null;
  inviteUrl: string;
  stats: { members: number; openTickets: number; warnings: number; tempRooms: number };
  problems: string[];
  activity: LogEntry[];
  roles: RoleOption[];
  channels: ChannelOption[];
  botPermissions: Record<string, string>;
  /** Other bots this one works alongside that are in the server. */
  partners: { wick: boolean; sapphire: boolean };
  /** Whether this person may switch music and recording for this bot. */
  audio: boolean;
  discordPermissions: string[];
}

export const fetchOverview = (path: string) => get<Overview>(`${path}/overview`);
