// Importing modules
import {
    ActionRowBuilder, ButtonBuilder, ButtonInteraction, ButtonStyle, ChannelType, ContainerBuilder, Guild, GuildMember,
    GuildTextBasedChannel, MessageFlags, OverwriteType, PermissionFlagsBits, SeparatorBuilder, StringSelectMenuBuilder,
    StringSelectMenuInteraction, TextChannel, TextDisplayBuilder,
} from "discord.js";
import Case from "../../shared/models/case.model.js";
import configStore from "../core/config.store.js";
import logEvent from "../core/log.service.js";
import logger from "../../shared/config/logger.config.js";
import BotError from "../core/errors.js";
import safeRoles from "./safe.roles.js";
import type IntroService from "./intro.service.js";

const { ViewChannel, ReadMessageHistory, SendMessages } = PermissionFlagsBits;

const text = (content: string) => new TextDisplayBuilder().setContent(content);
const row = <T extends ButtonBuilder | StringSelectMenuBuilder>(item: T) => new ActionRowBuilder<T>().addComponents(item);
export const startButton = () => new ButtonBuilder().setCustomId("onboard:start").setLabel("Get started").setStyle(ButtonStyle.Primary);
const message = (container: ContainerBuilder) => ({ flags: MessageFlags.IsComponentsV2 as const, components: [container] });

/**
 * Welcomes new members and lets them set themselves up: automatic roles on joining, then the rules
 * and a few questions that hand out roles. Works on any server, without Discord's Community onboarding.
 */
class OnboardingService {
    private creating = new Map<string, Promise<TextChannel>>();

    constructor(private botId: string, private intros: IntroService) {}

    private async settings(guildId: string) {
        return (await configStore.get(this.botId, guildId)).onboarding;
    }

    private quarantined(member: GuildMember) {
        return Case.exists({ botId: this.botId, guildId: member.guild.id, userId: member.id, type: "quarantine", active: true });
    }

    private fill(template: string, guild: Guild, userId?: string) {
        return template.replaceAll("{server}", guild.name).replaceAll("{count}", String(guild.memberCount)).replaceAll("{user}", userId ? `<@${userId}>` : "there");
    }

    private async welcomeChannel(guild: Guild) {
        const settings = await this.settings(guild.id);
        const chosen = guild.channels.cache.get(settings.channelId);
        if (chosen) return chosen as TextChannel;
        let pending = this.creating.get(guild.id);
        if (!pending) {
            pending = (async () => {
                const made = await guild.channels.create({
                    name: "welcome",
                    type: ChannelType.GuildText,
                    permissionOverwrites: [
                        { id: guild.roles.everyone.id, type: OverwriteType.Role, allow: [ViewChannel, ReadMessageHistory], deny: [SendMessages] },
                        { id: guild.client.user.id, type: OverwriteType.Member, allow: [ViewChannel, SendMessages, ReadMessageHistory] },
                    ],
                    reason: "Onboarding",
                });
                await configStore.update(this.botId, guild.id, { onboarding: { ...(await this.settings(guild.id)), channelId: made.id } });
                return made;
            })().finally(() => this.creating.delete(guild.id));
            this.creating.set(guild.id, pending);
        }
        return pending;
    }

    private greeting(guild: Guild, title: string, body: string, userId?: string) {
        return message(new ContainerBuilder().setAccentColor(0x5b66f4)
            .addTextDisplayComponents(text(`## ${this.fill(title, guild, userId)}\n${this.fill(body, guild, userId)}`))
            .addActionRowComponents(row(startButton())));
    }

    // gives the joining roles and greets the member
    async onJoin(member: GuildMember) {
        const settings = await this.settings(member.guild.id);
        if (!settings.enabled || member.user.bot || await this.quarantined(member)) return;

        const roles = safeRoles(member.guild, settings.autoRoleIds);
        if (roles.length) await member.roles.add(roles, "Joined the server").catch((error) => logger.warn({ err: error }, "Could not give joining roles"));
        if (roles.length < settings.autoRoleIds.length) {
            await logEvent(this.botId, member.guild, "members", "Some joining roles were skipped: they are above mine, have staff powers or no longer exist.");
        }

        // the designed welcome message greets them instead, when it is on
        if ((await configStore.get(this.botId, member.guild.id)).welcome.enabled) return;
        const channel = await this.welcomeChannel(member.guild);
        await channel.send({ ...this.greeting(member.guild, settings.title, settings.message, member.id), allowedMentions: { users: [member.id] } });
    }

    // a standing button for members who joined before onboarding existed
    async sendPanel(channel: GuildTextBasedChannel) {
        const settings = await this.settings(channel.guildId);
        if (!settings.enabled) throw new BotError("Turn onboarding on and save first.");
        await channel.send(this.greeting(channel.guild, settings.title, settings.message));
    }

    // the private set-up screen: rules, one menu per question, and a finish button
    private async screen(member: GuildMember) {
        const settings = await this.settings(member.guild.id);
        const container = new ContainerBuilder().setAccentColor(0x5b66f4)
            .addTextDisplayComponents(text(`## ${this.fill(settings.title, member.guild, member.id)}`));
        if (settings.rules) container.addTextDisplayComponents(text(`### Rules\n${settings.rules}`)).addSeparatorComponents(new SeparatorBuilder());

        settings.questions.forEach((item, index) => {
            const usable = safeRoles(member.guild, item.options.map((option) => option.roleId));
            const choices = item.options.filter((option) => usable.includes(option.roleId));
            if (!choices.length) return;
            const menu = new StringSelectMenuBuilder().setCustomId(`onboard:pick:${index}`).setPlaceholder("Choose")
                .setMinValues(0).setMaxValues(item.multiple ? choices.length : 1)
                .addOptions(choices.map((option) => ({ label: option.label, value: option.roleId, default: member.roles.cache.has(option.roleId) && item.multiple })));
            container.addTextDisplayComponents(text(`**${item.question}**`)).addActionRowComponents(row(menu));
        });

        container.addActionRowComponents(row(
            new ButtonBuilder().setCustomId("onboard:done").setLabel(settings.rules ? "I agree to the rules" : "Finish").setStyle(ButtonStyle.Success),
        ));
        return message(container);
    }

    private async allowed(member: GuildMember) {
        if (!(await this.settings(member.guild.id)).enabled) throw new BotError("Onboarding is turned off here.");
        if (await this.quarantined(member)) throw new BotError("You cannot do this while in quarantine.");
    }

    async onButton(interaction: ButtonInteraction) {
        if (!interaction.inCachedGuild()) throw new BotError("Use this inside the server.");
        const { member, guild } = interaction;
        await this.allowed(member);
        if (interaction.customId.startsWith("onboard:start")) return this.screen(member);

        const { memberRoleId } = await this.settings(guild.id);
        if (memberRoleId) {
            if (!safeRoles(guild, [memberRoleId]).length) throw new BotError("I cannot give the member role. Ask staff to check it in the dashboard.");
            await member.roles.add(memberRoleId, "Finished onboarding");
        }
        await logEvent(this.botId, guild, "members", `${member.user.tag} finished onboarding.`);
        return this.intros.offer(member, "You are all set. Enjoy the server!");
    }

    // gives the chosen roles of one question and takes away the ones no longer chosen
    async onSelect(interaction: StringSelectMenuInteraction) {
        if (!interaction.inCachedGuild()) throw new BotError("Use this inside the server.");
        const { member, guild } = interaction;
        await this.allowed(member);
        const question = (await this.settings(guild.id)).questions[Number(interaction.customId.split(":")[2])];
        if (!question) throw new BotError("This question has changed. Press Get started again.");

        const usable = safeRoles(guild, question.options.map((option) => option.roleId));
        const chosen = usable.filter((id) => interaction.values.includes(id)).slice(0, question.multiple ? usable.length : 1);
        const dropped = usable.filter((id) => !chosen.includes(id) && member.roles.cache.has(id));
        if (dropped.length) await member.roles.remove(dropped, "Changed their choice");
        if (chosen.length) await member.roles.add(chosen, "Chosen while setting up");
        return "Saved.";
    }
}

export default OnboardingService;
