// Importing modules
import type { GuildConfig } from "../../shared/schemas/guildConfig.schema.js";

const INVITE = /(discord\.gg|discord(app)?\.com\/invite|dsc\.gg)\/[a-z0-9-]+/i;
const LINK = /https?:\/\/\S+/i;
const INVISIBLE = /[­​-‏⁠-⁤﻿]/g;

// folds look-alike characters and removes invisible ones used to slip past filters
function normalise(text: string) {
    return text.normalize("NFKC").replace(INVISIBLE, "").toLowerCase();
}

// matches a banned word or phrase only as a whole word
function containsWord(text: string, word: string) {
    const escaped = normalise(word).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, "u").test(text);
}

/**
 * Returns why a message breaks the content rules, or null if it is fine.
 * Spam rate is checked separately because it depends on message history.
 */
function findViolation(content: string, mentions: number, rules: GuildConfig["automod"]): string | null {
    const text = normalise(content);

    if (rules.bannedWords.some((word) => containsWord(text, word))) return "used a banned word";
    if (rules.blockInvites && INVITE.test(text)) return "posted a server invite";
    if (rules.blockLinks && LINK.test(text)) return "posted a link";
    if (rules.maxMentions > 0 && mentions > rules.maxMentions) return "mentioned too many people";

    if (rules.capsPercent > 0) {
        const letters = content.match(/\p{L}/gu) ?? [];
        const capitals = content.match(/\p{Lu}/gu) ?? [];
        if (letters.length >= 10 && (capitals.length / letters.length) * 100 >= rules.capsPercent) {
            return "used too many capital letters";
        }
    }

    return null;
}

export default findViolation;
