import type { CustomCommand } from "../api/config.types";

export const NEW_COMMAND: CustomCommand = {
  name: "", description: "A custom command", title: "", reply: "Done, {user}!", color: "#5b66f4", private: false,
  channelId: "", target: "self", giveRoleIds: [], removeRoleIds: [], toggle: false, allowedRoleIds: [],
  allowedUserIds: [], channelIds: [], cooldownSeconds: 0, input: "", steps: [],
};
