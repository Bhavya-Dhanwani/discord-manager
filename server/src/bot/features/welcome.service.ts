// Importing modules
import { ActionRowBuilder, ButtonBuilder, EmbedBuilder, GuildMember, GuildTextBasedChannel, PartialGuildMember } from "discord.js";
import configStore from "../core/config.store.js";
import logger from "../../shared/config/logger.config.js";
import BotError from "../core/errors.js";
import welcomeImage from "./welcome.card.js";
import welcomeGuide, { GuidePicture } from "./welcome.guide.js";
import { startButton } from "./onboarding.service.js";
import Template from "../../shared/models/template.model.js";
import type StudioService from "./studio.service.js";
import type { Design } from "./studio.service.js";
import picture from "../../shared/utils/picture.util.js";

type Person = GuildMember | PartialGuildMember;

const STOCK_MESSAGE = "Glad to have you, {name}. You are member #{count}.";

// the words people can put in their messages
const fill = (template: string, member: Person) => template
    .replaceAll("{user}", `<@${member.id}>`)
    .replaceAll("{name}", member.displayName ?? member.user.username)
    .replaceAll("{server}", member.guild.name)
    .replaceAll("{count}", String(member.guild.memberCount));

/**
 * The server's own welcome and goodbye messages, designed in the dashboard.
 */
class WelcomeService {
    constructor(private botId: string, private studio: StudioService) {}

    // a workspace design with the placeholders filled in everywhere people can read
    private personal(design: Design, member: GuildMember): Design {
        const text = (value: string) => fill(value ?? "", member);
        return {
            ...design,
            content: text(design.content).slice(0, 2000),
            embeds: design.embeds.map((embed) => ({
                ...embed, title: text(embed.title).slice(0, 256), description: text(embed.description).slice(0, 4096),
                author: text(embed.author).slice(0, 256), footer: text(embed.footer).slice(0, 2048),
                fields: embed.fields.map((field) => ({ ...field, name: text(field.name).slice(0, 256), value: text(field.value).slice(0, 1024) })),
            })),
        };
    }

    private async settings(guildId: string) {
        return configStore.get(this.botId, guildId);
    }

    private async build(member: GuildMember) {
        const config = await this.settings(member.guild.id);
        const { welcome, onboarding } = config;
        const saved = welcome.templateId
            ? await Template.findOne({ _id: welcome.templateId, botId: this.botId, guildId: member.guild.id }).lean()
            : null;
        if (saved) {
            const message = await this.studio.build(member.guild, this.personal(saved.message as Design, member));
            // the welcome picture goes into the first card that has no image of its own
            const free = message.embeds.find((embed) => !embed.data.image);
            const files = [];
            if (welcome.image === "card" && free) {
                const picture = await welcomeImage(member, welcome.color).catch(() => null);
                if (picture) {
                    files.push(picture);
                    free.setImage("attachment://welcome.png");
                }
            }
            if (welcome.showCount) message.embeds.at(-1)?.addFields(this.countField(member));
            return { ...message, content: message.content || undefined, files, allowedMentions: { users: [member.id] } };
        }
        if (welcome.layout === "guide") {
            let image: GuidePicture | null = null;
            if (welcome.image === "card") {
                // a drawing problem must not cost the member their greeting
                const drawn = await welcomeImage(member, welcome.color).catch((error) => {
                    logger.warn({ err: error }, "Could not draw a welcome card");
                    return null;
                });
                if (drawn) image = { url: "attachment://welcome.png", files: [drawn] };
            } else if (welcome.image === "link") image = await picture(this.botId, member.guild.id, welcome.imageUrl, "welcome-picture") ?? null;
            // the stock sentence repeats what the guide already says, so only the owner's own words are added
            const own = welcome.message === STOCK_MESSAGE ? "" : fill(welcome.message, member);
            return welcomeGuide(member, config, own, image, onboarding.enabled ? [startButton()] : []);
        }

        const embed = new EmbedBuilder().setColor(Number.parseInt(welcome.color.slice(1), 16));
        if (welcome.title) embed.setTitle(fill(welcome.title, member).slice(0, 256));
        if (welcome.message) embed.setDescription(fill(welcome.message, member).slice(0, 4096));
        if (welcome.footer) embed.setFooter({ text: fill(welcome.footer, member).slice(0, 2048) });
        if (welcome.showAvatar) embed.setThumbnail(member.displayAvatarURL({ size: 256 }));
        if (welcome.showCount) embed.addFields(this.countField(member));

        const files = [];
        if (welcome.image === "card") {
            // a drawing problem must not cost the member their greeting
            const picture = await welcomeImage(member, welcome.color).catch((error) => {
                logger.warn({ err: error }, "Could not draw a welcome card");
                return null;
            });
            if (picture) {
                files.push(picture);
                embed.setImage("attachment://welcome.png");
            }
        } else if (welcome.image === "link") {
            const own = await picture(this.botId, member.guild.id, welcome.imageUrl, "welcome-picture");
            if (own) {
                embed.setImage(own.url);
                files.push(...own.files);
            }
        }

        return {
            content: fill(welcome.content, member).slice(0, 2000) || undefined,
            embeds: [embed],
            files,
            // with onboarding on, the greeting carries its button instead of a second message
            components: onboarding.enabled ? [new ActionRowBuilder<ButtonBuilder>().addComponents(startButton())] : [],
            allowedMentions: { users: [member.id] },
        };
    }

    private countField(member: Person) {
        return { name: "👥 Members", value: `**${member.guild.memberCount}**`, inline: true };
    }

    private channel(member: Person, id: string) {
        const channel = member.guild.channels.cache.get(id) ?? member.guild.systemChannel;
        return channel?.isTextBased() ? channel : null;
    }

    async onJoin(member: GuildMember) {
        const { welcome } = await this.settings(member.guild.id);
        if (member.user.bot) return;
        if (welcome.enabled) {
            const channel = this.channel(member, welcome.channelId);
            if (channel) await channel.send(await this.build(member));
        }
        // many people keep direct messages closed, which is fine
        if (welcome.dmEnabled && welcome.dmMessage) await member.send({ content: fill(welcome.dmMessage, member) }).catch(() => {});
    }

    async onLeave(member: Person) {
        const { welcome } = await this.settings(member.guild.id);
        if (!welcome.goodbyeEnabled || !welcome.goodbyeMessage || member.user.bot) return;
        const channel = this.channel(member, welcome.goodbyeChannelId);
        const embed = new EmbedBuilder().setColor(0x8e95a5).setDescription(fill(welcome.goodbyeMessage, member).slice(0, 4096));
        if (welcome.showCount) embed.addFields(this.countField(member));
        if (channel) await channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
    }

    // shows the saved design in a channel, greeting the bot itself so nobody is pinged
    async test(channel: GuildTextBasedChannel) {
        const me = channel.guild.members.me;
        if (!me) throw new BotError("I am not ready yet. Try again in a moment.");
        await channel.send({ ...(await this.build(me)), allowedMentions: { parse: [] } });
    }
}

export default WelcomeService;
