export interface Embed {
  title: string;
  description: string;
  url: string;
  color: string;
  author: string;
  footer: string;
  image: string;
  thumbnail: string;
  fields: { name: string; value: string; inline: boolean }[];
}

export type ButtonAction = "link" | "role" | "reply" | "ticket" | "verify" | "start" | "profile";

export interface DesignButton {
  label: string;
  action: ButtonAction;
  url: string;
  color: "primary" | "secondary" | "success" | "danger";
  emoji: string;
  roleId: string;
  mode: "toggle" | "give" | "remove";
  reply: string;
}

export interface DesignMenu {
  placeholder: string;
  multiple: boolean;
  options: { label: string; description: string; roleId: string }[];
}

export interface Design {
  content: string;
  embeds: Embed[];
  buttons: DesignButton[];
  menu?: DesignMenu | null;
}

export interface Posted {
  id: string;
  author: string;
  avatarUrl: string;
  createdAt: number;
  attachments: number;
  editable: boolean;
  design: Design;
}

export interface Template {
  _id: string;
  name: string;
  message: Design;
}

export interface Webhook {
  id: string;
  name: string;
  channelId: string;
  channel: string;
  avatarUrl: string | null;
  creator: string;
  hasUrl: boolean;
}

export type FeedKind = "youtube" | "rss" | "incoming";

export interface Feed {
  _id: string;
  kind: FeedKind;
  name: string;
  channelId: string;
  enabled: boolean;
  error: string;
  checkedAt?: string;
}

export const NEW_EMBED: Embed = { title: "", description: "", url: "", color: "#5b66f4", author: "", footer: "", image: "", thumbnail: "", fields: [] };
export const NEW_DESIGN: Design = { content: "", embeds: [], buttons: [], menu: null };
export const NEW_BUTTON: DesignButton = { label: "", action: "link", url: "", color: "primary", emoji: "", roleId: "", mode: "toggle", reply: "" };
