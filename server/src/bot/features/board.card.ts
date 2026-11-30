// Importing modules
import { EmbedBuilder } from "discord.js";

const MEDALS = ["🥇", "🥈", "🥉"];

// a gold ranked list used by every leaderboard
function boardCard(title: string, rows: { userId: string; value: string }[], icon?: string | null) {
    const embed = new EmbedBuilder().setColor(0xf5b942).setTitle(`🏆 ${title} leaderboard`)
        .setDescription(rows.map((row, index) => `${MEDALS[index] ?? `\`#${index + 1}\``} <@${row.userId}>\n┗ ${row.value}`).join("\n"))
        .setTimestamp();
    if (icon) embed.setThumbnail(icon);
    return { embeds: [embed] };
}

export default boardCard;
