// Importing modules
import {
    ActionRowBuilder, AttachmentBuilder, ButtonBuilder, ButtonStyle, ContainerBuilder, GuildMember, MediaGalleryBuilder, MessageFlags,
    PermissionFlagsBits, SectionBuilder, SeparatorBuilder, TextDisplayBuilder, ThumbnailBuilder,
} from "discord.js";
import type { GuildConfig } from "../../shared/schemas/guildConfig.schema.js";

export interface GuidePicture {
    url: string;
    files: (AttachmentBuilder | { attachment: unknown; name: string })[];
}

const text = (content: string) => new TextDisplayBuilder().setContent(content);

// the channels a newcomer is pointed to, found by what they are set as or by name
function places(member: GuildMember, config: GuildConfig) {
    const { channels } = member.guild;
    const named = (pattern: RegExp) => [...channels.cache.values()]
        .find((channel) => channel.isTextBased() && !channel.isThread() && pattern.test(channel.name) && !/staff|mod|log/i.test(channel.name));
    return {
        verify: named(/verif/i),
        rules: named(/rules/i),
        announcements: named(/announcement/i),
        profiles: channels.cache.get(config.profiles.channelId),
        support: channels.cache.get(config.tickets.channelId),
    };
}

/**
 * The greeting laid out as a short guide: who arrived, what to do first (verifying), what opens
 * afterwards, and buttons that jump straight there.
 */
function welcomeGuide(member: GuildMember, config: GuildConfig, greeting: string, picture: GuidePicture | null, extra: ButtonBuilder[] = []) {
    const { welcome } = config;
    const { guild } = member;
    const found = places(member, config);
    const name = (member.displayName ?? member.user.username).replace(/`/g, "'");
    const joined = Math.floor((member.joinedTimestamp ?? Date.now()) / 1000);
    const title = (welcome.title || "Welcome to {server}!").replaceAll("{server}", guild.name).replaceAll("{name}", name)
        .replaceAll("{count}", String(guild.memberCount)).replaceAll("{user}", name).replace(/!+$/, "");
    const head = [
        text(`## ✨ ${title.slice(0, 180)} ✨\n\`\`\`\nGlad to have you here, ${name}!\n\`\`\``),
        text(`> You are our **#${guild.memberCount}** member.${greeting ? `\n\n${greeting.slice(0, 1500)}` : ""}`),
        text(`👤 **Member:** <@${member.id}>\n⏰ **Joined:** <t:${joined}:R> • <t:${joined}:d>`),
    ];

    const container = new ContainerBuilder().setAccentColor(Number.parseInt(welcome.color.slice(1), 16));
    const avatar = member.displayAvatarURL?.({ size: 256 });
    if (avatar) {
        container.addSectionComponents(new SectionBuilder().addTextDisplayComponents(...head)
            .setThumbnailAccessory(new ThumbnailBuilder({ media: { url: avatar } })));
    } else container.addTextDisplayComponents(...head);

    if (found.verify) {
        container.addSeparatorComponents(new SeparatorBuilder()).addTextDisplayComponents(text([
            "### 🔓 Verify to unlock the server",
            `**1.** Open <#${found.verify.id}> and press **Verify**.`,
            "**2.** Complete the quick check.",
            "**3.** Every channel opens for you.",
        ].join("\n")));
    }
    const later = [
        found.profiles && `🪪 **Create your profile** in <#${found.profiles.id}>`,
        found.announcements && `🔔 **Catch the news** in <#${found.announcements.id}>`,
        found.support && `🎫 **Need help?** Ask in <#${found.support.id}>`,
        "🚀 **Explore the channels** and join the conversation",
    ].filter(Boolean);
    container.addSeparatorComponents(new SeparatorBuilder()).addTextDisplayComponents(text([
        found.rules ? `📜 **Read our rules** in <#${found.rules.id}>` : "",
        found.verify ? "\n-# After you verify" : "",
        ...later,
        "\n🤍 **We hope you enjoy your stay. Welcome aboard!**",
        welcome.footer ? `-# ${welcome.footer.replaceAll("{server}", guild.name).replaceAll("{name}", name).slice(0, 200)}` : "",
    ].filter(Boolean).join("\n")));

    // a button only for a room the newcomer can open right now
    const open = (channel: typeof found.verify) => Boolean(channel && "permissionsFor" in channel && channel.permissionsFor(guild.id)?.has(PermissionFlagsBits.ViewChannel));
    const jump = (channel: typeof found.verify, label: string, emoji: string) => open(channel)
        ? [new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(label).setEmoji(emoji).setURL(`https://discord.com/channels/${guild.id}/${channel!.id}`)]
        : [];
    const buttons = [...jump(found.verify, "Verify", "✅"), ...jump(found.rules, "Rules", "📜"), ...jump(found.support, "Support", "🎫"), ...extra];
    if (buttons.length) {
        container.addSeparatorComponents(new SeparatorBuilder())
            .addActionRowComponents(new ActionRowBuilder<ButtonBuilder>().addComponents(buttons.slice(0, 5)));
    }
    if (picture) container.addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ media: { url: picture.url } }));

    return {
        flags: MessageFlags.IsComponentsV2 as const,
        components: [container],
        files: (picture?.files ?? []) as AttachmentBuilder[],
        allowedMentions: { users: [member.id] },
    };
}

export default welcomeGuide;
