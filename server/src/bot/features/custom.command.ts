// Importing modules
import { ApplicationCommandOptionType, ApplicationCommandType, ChatInputCommandInteraction, EmbedBuilder, Guild } from "discord.js";
import Case from "../../shared/models/case.model.js";
import configStore from "../core/config.store.js";
import logEvent from "../core/log.service.js";
import BotError from "../core/errors.js";
import card from "../core/reply.js";
import safeRoles from "./safe.roles.js";
import toAccessMember from "../core/member.js";
import SlidingWindow from "../core/window.js";
import runStep from "./custom.steps.js";
import { mayUse } from "./custom.rules.js";
import type { BotServices } from "../core/services.js";
import type { GuildConfig } from "../../shared/schemas/guildConfig.schema.js";
import { markExported } from "./form.export.js";

type CustomCommand = GuildConfig["commands"]["list"][number];

// what Discord needs to know to show the server's own slash commands
function customDefinitions(list: CustomCommand[]) {
    return list.map((command) => ({
        type: ApplicationCommandType.ChatInput as const,
        name: command.name,
        description: command.description,
        options: [
            ...(command.target === "member" ? [{ type: ApplicationCommandOptionType.User as const, name: "member", description: "Who it is for", required: true }] : []),
            ...(command.input ? [{ type: ApplicationCommandOptionType.String as const, name: "text", description: command.input, required: true }] : []),
        ],
    }));
}

const uses = new SlidingWindow();

// runs one command built in the dashboard: roles first, then its steps, then the reply card
async function runCustom(interaction: ChatInputCommandInteraction<"cached">, services: BotServices, command: CustomCommand) {
    const { botId } = services;
    // deleting recent messages would take a visible "thinking" reply with it
    const hidden = command.private || command.steps.some((step) => step.type === "purge" || step.type === "formresults");
    await interaction.deferReply({ flags: hidden ? "Ephemeral" : undefined });
    const { guild, member } = interaction;
    const config = await configStore.get(botId, guild.id);
    if (!mayUse(command, toAccessMember(member), config)) throw new BotError("You do not have permission to use this command.");
    if (command.channelIds.length && !command.channelIds.includes(interaction.channelId)) {
        throw new BotError(`Use this command in ${command.channelIds.map((id) => `<#${id}>`).join(" ")}.`);
    }

    const target = command.target === "member" ? interaction.options.getMember("member") : member;
    if (!target) throw new BotError("That person is not in this server.");
    if (command.cooldownSeconds && uses.hit(`${guild.id}:${command.name}:${member.id}`, command.cooldownSeconds * 1000) > 1) {
        throw new BotError(`Wait before using this again. It works once every ${command.cooldownSeconds} seconds.`);
    }

    const changes: string[] = [];
    if (command.giveRoleIds.length || command.removeRoleIds.length) {
        if (await Case.exists({ botId, guildId: guild.id, userId: target.id, type: "quarantine", active: true })) {
            throw new BotError("Roles cannot be changed while they are in quarantine.");
        }
        const give = safeRoles(guild, command.giveRoleIds);
        const take = safeRoles(guild, command.removeRoleIds);
        if (give.length < command.giveRoleIds.length || take.length < command.removeRoleIds.length) {
            throw new BotError("I cannot change one of these roles: it is above mine, has staff powers or no longer exists.");
        }
        const reason = `/${command.name} used by ${member.user.tag}`;
        const names = (ids: string[]) => ids.map((id) => `<@&${id}>`).join(" ");
        // a toggle command takes the roles back from someone who already has them all
        const undo = command.toggle && give.length > 0 && give.every((id) => target.roles.cache.has(id));
        const removing = undo ? give : take.filter((id) => target.roles.cache.has(id));
        const adding = undo ? [] : give.filter((id) => !target.roles.cache.has(id));
        if (adding.length) await target.roles.add(adding, reason);
        if (removing.length) await target.roles.remove(removing, reason);
        if (adding.length) changes.push(`✅ Added ${names(adding)}`);
        if (removing.length) changes.push(`➖ Removed ${names(removing)}`);
    }

    const typed = command.input ? interaction.options.getString("text") ?? "" : "";
    // what was typed goes in last, so placeholders inside it stay as written
    const fill = (text: string) => text.replaceAll("{user}", `<@${target.id}>`).replaceAll("{actor}", `<@${member.id}>`)
        .replaceAll("{server}", guild.name).replaceAll("{count}", String(guild.memberCount))
        .replaceAll("{channel}", `<#${interaction.channelId}>`).replaceAll("{text}", () => typed);
    const secrets: Parameters<typeof runStep>[1]["secrets"] = [];
    const chosen = command.target === "member";
    for (const step of command.steps) changes.push(await runStep(step, { interaction, services, target, name: command.name, fill, chosen, secrets }));

    const filled = fill(command.reply);
    const body = [filled, ...changes].filter(Boolean).join("\n") || "Done.";
    const embed = new EmbedBuilder().setColor(Number.parseInt(command.color.slice(1), 16)).setDescription(body.slice(0, 4096));
    if (command.title) embed.setTitle(command.title);
    await logEvent(botId, guild, "members", `${member.user.tag} used /${command.name}${target.id === member.id ? "" : ` on ${target.user.tag}`}.`);

    const answer = { embeds: [embed], allowedMentions: { users: [target.id] } };
    const channel = command.channelId ? guild.channels.cache.get(command.channelId) : null;
    if (command.channelId) {
        if (!channel?.isTextBased()) throw new BotError("The channel this command posts in no longer exists.");
        await channel.send({ content: `<@${target.id}>`, ...answer });
        await interaction.editReply(card(`Posted in <#${channel.id}>.`, "extras"));
    } else await interaction.editReply(answer);
    // answers go to the person alone, even when the reply card is posted in a channel
    for (const report of secrets) {
        await interaction.followUp({ ...card(report.text, "extras"), files: report.files, flags: "Ephemeral", allowedMentions: { parse: [] } });
        if (report.files.length) await markExported(botId, report.ids);
    }
}

const customFor = async (botId: string, guild: Guild) => (await configStore.get(botId, guild.id)).commands.list;

export { customDefinitions, customFor, runCustom };
