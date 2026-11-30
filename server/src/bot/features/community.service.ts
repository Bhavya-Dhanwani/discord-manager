// Importing modules
import {
    ActionRowBuilder, ButtonBuilder, ButtonInteraction, ButtonStyle, Client, ContainerBuilder, GuildTextBasedChannel, Message,
    MediaGalleryBuilder, MessageFlags, SeparatorBuilder, TextDisplayBuilder,
} from "discord.js";
import configStore from "../core/config.store.js";
import logEvent from "../core/log.service.js";
import BotError from "../core/errors.js";
import card from "../core/reply.js";
import toAccessMember from "../core/member.js";
import { hasPermission } from "../core/access.js";
import SlidingWindow from "../core/window.js";
import { DANGEROUS_PERMISSIONS } from "./security.rules.js";
import type XpService from "./xp.service.js";
import type ProfileService from "./profile.service.js";
import type IntroService from "./intro.service.js";
import { WICK_ID } from "../../shared/constants/partners.constants.js";
import picture from "../../shared/utils/picture.util.js";

// verification, the server's own commands, and short text commands such as !rank
class CommunityService {
    private cooldown = new SlidingWindow();

    constructor(private botId: string, private xp: XpService, private profile: ProfileService, private intros: IntroService) {}

    // the reply of one of the server's custom commands
    async custom(guildId: string, name: string) {
        const { community } = await configStore.get(this.botId, guildId);
        const found = community.customCommands.find((item) => item.name === name.trim().toLowerCase());
        if (!found) {
            const names = community.customCommands.map((item) => item.name).join(", ");
            throw new BotError(names ? `Available: ${names}`.slice(0, 2000) : "No custom commands are set up yet.");
        }
        return found.value;
    }

    // answers prefix commands; anything unknown is ignored silently
    async onMessage(message: Message) {
        if (!message.inGuild() || message.author.bot || !message.member) return;
        const { community } = await configStore.get(this.botId, message.guildId);
        const { prefix } = community;
        if (!prefix || !message.content.startsWith(prefix)) return;
        const name = message.content.slice(prefix.length).split(/\s+/)[0].toLowerCase();

        const run = {
            r: () => this.profile.card(message.guildId, message.author, message.author.id),
            rank: () => this.profile.card(message.guildId, message.author, message.author.id),
            profile: async () => {
                const mentioned = message.mentions.users.first();
                const wanted = mentioned ? await message.guild.members.fetch(mentioned.id).catch(() => null) : null;
                if (mentioned && !wanted) throw new BotError("That person is not in this server.");
                return this.intros.view(message.member!, wanted);
            },
            d: () => this.profile.daily(message.member!),
            daily: () => this.profile.daily(message.member!),
            lb: async () => (await this.xp.leaderboard(message.guildId, 10, true))
                .map((item, index) => `**${index + 1}.** <@${item.userId}> · ${item.xp} XP`).join("\n") || "Nobody has XP yet.",
        }[name] ?? (community.customCommands.some((item) => item.name === name) ? () => this.custom(message.guildId, name) : null);

        if (!run || this.cooldown.hit(`${message.guildId}:${message.author.id}`, 3000) > 1) return;
        // text commands follow the same permissions as their slash versions
        const needed = ["r", "rank", "d", "daily", "lb", "profile"].includes(name) ? "levels.view" : "general.info";
        if (!hasPermission(toAccessMember(message.member), await configStore.get(this.botId, message.guildId), needed)) return;
        const reply = await run().catch((error) => {
            if (error instanceof BotError) return error.message;
            throw error;
        });
        await message.reply({ ...(typeof reply === "string" ? card(reply) : reply), allowedMentions: { parse: [], repliedUser: false } });
    }

    // the role verification hands out, refused if it could be used to take over the server
    private async verifyRole(guildId: string, client: Client<true>) {
        const guild = client.guilds.cache.get(guildId);
        // two verifications would hand out access around each other, so ours stands down for Wick
        if (await guild?.members.fetch(WICK_ID).catch(() => null)) {
            throw new BotError("Wick handles verification in this server, so this button is switched off. Verify with Wick.");
        }
        const { community } = await configStore.get(this.botId, guildId);
        const role = guild?.roles.cache.get(community.verifyRoleId);
        if (!role) throw new BotError("Choose a verification role in the dashboard first.");
        if (role.permissions.bitfield & DANGEROUS_PERMISSIONS) throw new BotError("The verification role has staff powers, so I will not hand it out.");
        if (!role.editable) throw new BotError("Move my role above the verification role.");
        return role;
    }

    async sendVerifyPanel(channel: GuildTextBasedChannel) {
        await this.verifyRole(channel.guildId, channel.client);
        const { community } = await configStore.get(this.botId, channel.guildId);
        const image = await picture(this.botId, channel.guildId, community.verifyImage, "verify");
        const container = new ContainerBuilder().setAccentColor(0x3ecf8e)
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${channel.guild.name} Verification`))
            .addSeparatorComponents(new SeparatorBuilder())
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${community.verifyText}\n\n• **Instant access** — your role and permissions are given at once.\n• **Protected community** — keeps our chats safe, friendly and free of spam.`))
            .addActionRowComponents(new ActionRowBuilder<ButtonBuilder>().addComponents(
                new ButtonBuilder().setCustomId("verify:me").setLabel("Verify").setEmoji("🔐").setStyle(ButtonStyle.Success),
            ));
        // the picture goes right under the heading
        if (image) container.spliceComponents(1, 0, new MediaGalleryBuilder().addItems({ media: { url: image.url } }));
        return channel.send({ flags: MessageFlags.IsComponentsV2, components: [container], files: image?.files ?? [], allowedMentions: { parse: [] } });
    }

    async onButton(interaction: ButtonInteraction, client: Client<true>) {
        if (!interaction.inCachedGuild()) throw new BotError("Use this inside the server.");
        const role = await this.verifyRole(interaction.guildId, client);
        if (interaction.member.roles.cache.has(role.id)) return this.intros.offer(interaction.member, "You are already verified.");
        await interaction.member.roles.add(role, "Verified with the button");
        // the gate opens at once rather than waiting for Discord to report the new role
        const { security } = await configStore.get(this.botId, interaction.guildId);
        if (security.unverifiedRoleId && interaction.member.roles.cache.has(security.unverifiedRoleId)) {
            await interaction.member.roles.remove(security.unverifiedRoleId, "Verified");
        }
        await logEvent(this.botId, interaction.guild, "members", `${interaction.user.tag} verified.`);
        return this.intros.offer(interaction.member, "You are verified.");
    }
}

export default CommunityService;
