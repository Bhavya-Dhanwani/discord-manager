// Importing modules
import { EmbedBuilder, Guild, GuildTextBasedChannel } from "discord.js";
import configStore from "../core/config.store.js";
import logEvent from "../core/log.service.js";
import BotError from "../core/errors.js";
import { withEmojis } from "./server.emojis.js";
import picture from "../../shared/utils/picture.util.js";

/**
 * Posts the server's rule book, one card per message, and edits those messages when posted again.
 */
class RulesService {
    constructor(private botId: string) {}

    private async cards(guild: Guild) {
        const { rules, tickets } = await configStore.get(this.botId, guild.id);
        const support = guild.channels.cache.has(tickets.channelId) ? `<#${tickets.channelId}>` : "the support channel";
        const fill = (text: string) => withEmojis(guild, text
            .replaceAll("{server}", guild.name).replaceAll("{count}", String(guild.memberCount)).replaceAll("{support}", support));
        // headings cannot show server emojis, so each title is the first line of its card
        const card = (color: string, title: string, text: string) => new EmbedBuilder()
            .setColor(Number.parseInt(color.slice(1), 16))
            .setDescription([title && `## ${fill(title)}`, fill(text)].filter(Boolean).join("\n").slice(0, 4096));

        const entries = [
            { embed: card(rules.color, rules.title, rules.intro || " "), image: rules.image },
            ...rules.sections.map((section) => ({ embed: card(section.color, section.title, section.text), image: section.image })),
            ...(rules.footer ? [{ embed: card(rules.color, "", rules.footer), image: "" }] : []),
        ];
        return Promise.all(entries.map(async ({ embed, image }, index) => {
            const found = await picture(this.botId, guild.id, image, `rules-${index}`);
            if (found) embed.setImage(found.url);
            return { embed, files: found?.files ?? [] };
        }));
    }

    async post(guild: Guild, channelId?: string) {
        const { rules } = await configStore.get(this.botId, guild.id);
        const target = channelId || rules.channelId;
        const channel = guild.channels.cache.get(target);
        if (!channel?.isTextBased()) throw new BotError("Pick a channel for the rules.");
        const cards = await this.cards(guild);
        // messages posted earlier are edited in place; a different channel starts afresh
        const earlier = rules.messageIds;
        const home = guild.channels.cache.get(rules.channelId) as GuildTextBasedChannel | undefined;

        const ids: string[] = [];
        let appended = false;
        for (const [index, { embed, files }] of cards.entries()) {
            const body = { embeds: [embed], files, allowedMentions: { parse: [] } };
            // once one card has to be sent anew, the rest follow so the order stays right
            const old = !appended && target === rules.channelId ? earlier[index] : undefined;
            const edited = old && await channel.messages.edit(old, { ...body, attachments: [] }).then(() => true, () => false);
            if (edited) ids.push(old);
            else {
                appended = true;
                ids.push((await (channel as GuildTextBasedChannel).send(body)).id);
            }
        }
        for (const id of earlier.filter((item) => !ids.includes(item))) await home?.messages.delete(id).catch(() => {});

        const current = (await configStore.get(this.botId, guild.id)).rules;
        await configStore.update(this.botId, guild.id, { rules: { ...current, channelId: target, messageIds: ids } });
        await logEvent(this.botId, guild, "dashboard", `Posted the rules in <#${target}>.`);
        return ids.length;
    }
}

export default RulesService;
