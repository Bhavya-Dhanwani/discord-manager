// Importing modules
import { EmbedBuilder } from "discord.js";

const TONES = {
    done: [0x5b66f4, ""],
    error: [0xf0655d, "⚠️ That didn't work"],
    moderation: [0xf0655d, "🛡️ Moderation"],
    tickets: [0x3ecf8e, "🎫 Tickets"],
    levels: [0xf5b942, "🏆 Levels"],
    groups: [0x9b59b6, "👥 Staff and teams"],
    extras: [0x2dc7d9, "✨ Extras"],
} as const;

export type Tone = keyof typeof TONES;

// wraps a plain answer in a coloured card, so every reply from the bot looks the same
function card(text: string, tone: Tone = "done") {
    const [color, title] = TONES[tone];
    const embed = new EmbedBuilder().setColor(color).setDescription(text.slice(0, 4096));
    if (title) embed.setTitle(title);
    return { embeds: [embed] };
}

export default card;
