// Importing modules
import {
    ApplicationCommandOptionType as Type, APIApplicationCommandBasicOption, AutocompleteInteraction, ChatInputCommandInteraction, InteractionEditReplyOptions,
} from "discord.js";
import type { Permission } from "../../shared/constants/permissions.constants.js";
import type { GuildConfig } from "../../shared/schemas/guildConfig.schema.js";
import type { BotServices } from "../core/services.js";

export interface CommandContext {
    interaction: ChatInputCommandInteraction<"cached">;
    services: BotServices;
    config: GuildConfig;
}

export interface Subcommand {
    name: string;
    description: string;
    options?: APIApplicationCommandBasicOption[];
    // bot permission needed to run it; omitted means everyone
    permission?: Permission;
    // visible to the whole channel instead of only the caller
    isPublic?: boolean;
    run(context: CommandContext): Promise<string | InteractionEditReplyOptions>;
    // choices offered while an option marked autocomplete is typed
    autocomplete?(context: { interaction: AutocompleteInteraction<"cached">; services: BotServices }): Promise<{ name: string; value: string }[]>;
}

export type Command = Subcommand | { name: string; description: string; subcommands: Subcommand[] };

type Extra = Partial<{ min_value: number; max_value: number; max_length: number; channel_types: number[]; autocomplete: boolean; choices: { name: string; value: string }[] }>;

const option = (type: Type) => (name: string, description: string, required = true, extra: Extra = {}) =>
    ({ type, name, description, required, ...extra }) as APIApplicationCommandBasicOption;

// shorthand builders for command options
export const options = {
    user: option(Type.User),
    text: option(Type.String),
    number: option(Type.Integer),
    channel: option(Type.Channel),
    role: option(Type.Role),
    toggle: option(Type.Boolean),
};
