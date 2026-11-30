// Importing modules
import {
    ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, FileUploadBuilder, GuildMember, LabelBuilder, ModalBuilder,
    TextInputBuilder, TextInputStyle,
} from "discord.js";
import levelFor from "./xp.rules.js";
import type { GuildConfig } from "../../shared/schemas/guildConfig.schema.js";

export interface ProfileData {
    profile?: { label?: string | null; value?: string | null }[];
    tags?: string[];
    xp?: number | null;
    points?: number | null;
}

const stamp = (time: number | null | undefined) => (time ? `<t:${Math.floor(time / 1000)}:F> (<t:${Math.floor(time / 1000)}:R>)` : "Unknown");

const button = (customId: string, label: string, style = ButtonStyle.Primary) =>
    new ButtonBuilder().setCustomId(customId).setLabel(label).setStyle(style);

// questions that ask for the member's name fill the Name line instead of adding their own
const NAME_QUESTION = /^(your )?name\b|call you/i;

/**
 * One member's card, as everyone sees it: their own words first, then what the server knows, one
 * fact to a line, then their roles and banner. It carries no editing buttons, because Discord shows
 * a message's buttons to every reader.
 */
function profileCard(member: GuildMember, data: ProfileData, config: Pick<GuildConfig, "profiles" | "community">, banner = "") {
    const { profiles, community } = config;
    const verified = community.verifyRoleId && member.roles.cache.has(community.verifyRoleId);
    const roles = [...member.roles.cache.values()].filter((role) => role.id !== member.guild.id)
        .sort((a, b) => b.position - a.position).slice(0, 20).map((role) => `<@&${role.id}>`);
    const xp = data.xp ?? 0;
    const answers = (data.profile ?? []).filter((item) => item.value).slice(0, 5)
        .map((item) => ({ label: (item.label || "About").replace(/[\s?:.]+$/, ""), value: item.value!.trim() }));
    const long = new Set(profiles.questions.filter((question) => question.long).map((question) => question.label.replace(/[\s?:.]+$/, "")));
    const name = answers.find((item) => NAME_QUESTION.test(item.label));
    const stories = answers.filter((item) => item !== name && long.has(item.label));
    const short = answers.filter((item) => item !== name && !long.has(item.label));
    const line = (label: string, value: string | number) => `**${label}:** ${value}`;
    const oneLine = (value: string) => value.replace(/\s*\n\s*/g, " ").slice(0, 200);

    const facts = [
        "## Info",
        line("Name", name ? oneLine(name.value) : member.displayName),
        line("Status", verified ? "🛡️ Verified" : "👤 Member"),
        ...short.map((item) => line(item.label, oneLine(item.value))),
        ...(data.tags?.length ? [line("Tags", data.tags.map((tag) => `\`${tag}\``).join(" "))] : []),
        line("Level", levelFor(xp)),
        line("XP", xp),
        line("Points", data.points ?? 0),
        line("Username", member.user.username),
        line("Member", `<@${member.id}>`),
        line("Discord ID", member.id),
        line("Joined Discord", stamp(member.user.createdTimestamp)),
        line("Joined Server", stamp(member.joinedTimestamp)),
        ...(roles.length ? ["## Roles", roles.join(", ")] : []),
    ].join("\n");
    // the first story reads as the introduction; any others get their question as a small heading
    const about = stories.map((item, index) => (index ? `**${item.label}**\n${item.value}` : item.value)).join("\n\n");
    const avatar = member.displayAvatarURL?.();
    const embed = new EmbedBuilder()
        .setColor(Number.parseInt(profiles.color.slice(1), 16))
        .setAuthor({ name: profiles.title.replaceAll("{name}", member.displayName).slice(0, 256), ...(avatar && { iconURL: avatar }) })
        // a very long introduction gives way, so the facts are never cut off
        .setDescription([about.slice(0, Math.max(0, 4090 - facts.length)), facts].filter(Boolean).join("\n\n").slice(0, 4096));
    if (banner) embed.setImage(banner);

    // the one button that is meant for other people
    const components = profiles.chat
        ? [new ActionRowBuilder<ButtonBuilder>().addComponents(button(`profile:chat:${member.id}`, "Start chat", ButtonStyle.Success))]
        : [];
    return { embeds: [embed], components, allowedMentions: { parse: [] } };
}

// the editing buttons, only ever sent in a reply that its owner alone can see
const ownerControls = (userId: string) => new ActionRowBuilder<ButtonBuilder>().addComponents(
    button(`profile:edit:${userId}`, "Edit info"),
    button(`profile:tags:${userId}`, "Edit tags"),
    button(`profile:banner:${userId}`, "Edit banner", ButtonStyle.Success),
    button(`profile:refresh:${userId}`, "Refresh", ButtonStyle.Secondary),
);

const tagsModal = (current: string[]) => {
    const input = new TextInputBuilder().setCustomId("tags").setStyle(TextInputStyle.Short).setRequired(false).setMaxLength(120);
    if (current.length) input.setValue(current.join(", ").slice(0, 120));
    return new ModalBuilder().setCustomId("profile:tags").setTitle("Your tags")
        .addLabelComponents(new LabelBuilder().setLabel("Up to 5, separated by commas").setDescription("Such as: coding, music, chess. Leave empty to clear.").setTextInputComponent(input));
};

const bannerModal = () => new ModalBuilder().setCustomId("profile:banner").setTitle("Your banner")
    .addLabelComponents(new LabelBuilder().setLabel("Picture").setDescription("PNG, JPG, GIF or WebP under 8 MB. Send nothing to remove it.")
        .setFileUploadComponent(new FileUploadBuilder().setCustomId("banner").setRequired(false).setMaxValues(1)));

// short words only, without mentions or formatting
const cleanTags = (text: string) => [...new Set(text.split(",").map((tag) => tag.replace(/[`@<>*_~|]/g, "").trim().slice(0, 20)).filter(Boolean))].slice(0, 5);

export { profileCard, ownerControls, tagsModal, bannerModal, cleanTags };
