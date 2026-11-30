// Importing modules
import { ChatInputCommandInteraction, GuildMember } from "discord.js";
import BotError from "../core/errors.js";
import { outranks } from "../core/access.js";
import toAccessMember from "../core/member.js";
import type { BotServices } from "../core/services.js";
import type { GuildConfig } from "../../shared/schemas/guildConfig.schema.js";
import { resultReport } from "./form.export.js";

type Step = GuildConfig["commands"]["list"][number]["steps"][number];

interface Context {
    interaction: ChatInputCommandInteraction<"cached">;
    services: BotServices;
    target: GuildMember;
    name: string;
    fill: (text: string) => string;
    // whether the command acts on a member the person chose
    chosen: boolean;
    // answers that only the person using the command may see
    secrets: Report[];
}

type Report = Awaited<ReturnType<typeof resultReport>>;

// does one step of a server's own command and says what happened
async function runStep(step: Step, { interaction, services, target, name, fill, chosen, secrets }: Context): Promise<string> {
    const { guild, member } = interaction;
    const reason = `/${name} used by ${member.user.tag}`;
    const text = fill(step.text).trim();
    const channel = step.channelId ? guild.channels.cache.get(step.channelId) : interaction.channel;
    const quiet = { allowedMentions: { users: [target.id] } };

    switch (step.type) {
        case "message":
            if (!channel?.isTextBased() || !text) throw new BotError("This command has no message or channel to send it to.");
            await channel.send({ content: text.slice(0, 2000), ...quiet });
            return `💬 Sent a message in <#${channel.id}>`;
        case "dm": {
            if (!text) throw new BotError("This command has no private message to send.");
            const sent = await target.send({ content: text.slice(0, 2000), ...quiet }).then(() => true, () => false);
            return sent ? "✉️ Sent a private message" : "✉️ Their private messages are closed";
        }
        case "nickname":
            // renaming someone else follows the same hierarchy as punishing them
            if (target.id !== member.id && !outranks(toAccessMember(member), toAccessMember(target))) {
                throw new BotError("You can only do this to members below your highest role.");
            }
            if (!target.manageable) throw new BotError("I cannot rename that member.");
            await target.setNickname(text.slice(0, 32) || null, reason);
            return text ? `✏️ Nickname set to ${text.slice(0, 32)}` : "✏️ Nickname reset";
        case "move":
            if (!channel?.isVoiceBased()) throw new BotError("The voice channel this command moves people to no longer exists.");
            if (!target.voice.channelId) throw new BotError("That member is not in a voice channel.");
            if (target.id !== member.id && !outranks(toAccessMember(member), toAccessMember(target))) {
                throw new BotError("You can only do this to members below your highest role.");
            }
            await target.voice.setChannel(channel.id, reason);
            return `🔀 Moved to <#${channel.id}>`;
        case "purge": {
            if (!channel || !("bulkDelete" in channel)) throw new BotError("Messages cannot be deleted there.");
            const removed = await channel.bulkDelete(Math.min(Math.max(step.amount, 1), 100), true);
            return `🧹 Deleted ${removed.size} message(s)`;
        }
        case "slowmode":
            if (!channel || !("setRateLimitPerUser" in channel)) throw new BotError("Slowmode cannot be set there.");
            await channel.setRateLimitPerUser(Math.min(Math.max(step.amount, 0), 21600), reason);
            return `🐢 Slowmode in <#${channel.id}> is ${Math.max(step.amount, 0)}s`;
        case "lock":
        case "unlock":
            if (!channel || !("permissionOverwrites" in channel)) throw new BotError("That channel cannot be locked.");
            await channel.permissionOverwrites.edit(guild.roles.everyone, { SendMessages: step.type === "lock" ? false : null }, { reason });
            return step.type === "lock" ? `🔒 Locked <#${channel.id}>` : `🔓 Unlocked <#${channel.id}>`;
        case "thread": {
            if (!channel || !("threads" in channel) || !("send" in channel)) throw new BotError("A thread cannot be started there.");
            const message = await channel.send({ content: `<@${target.id}>`, ...quiet });
            const thread = await message.startThread({ name: (text || `${name} · ${target.displayName}`).slice(0, 100), reason });
            return `🧵 Started <#${thread.id}>`;
        }
        case "formresults": {
            // a command that acts on a chosen member shows that member's answers
            const report = await resultReport(services.botId, guild, text, { userId: chosen ? target.id : undefined, roleId: step.roleId || undefined, recent: Math.max(step.amount, 0) }, step.format);
            secrets.push(report);
            return `📋 ${report.count} answer sheet(s), shown only to <@${member.id}>`;
        }
        case "xp":
            return services.profile.giveXp(member, target, step.amount);
        case "points":
            return services.profile.givePoints(member, target, step.amount);
        default:
            // moderation keeps its own hierarchy checks, case history, anti-nuke limit and logs
            return services.moderation.run(guild, {
                action: step.type, userId: target.id, actor: member, minutes: step.amount || undefined, reason: text || reason,
            });
    }
}

export default runStep;
