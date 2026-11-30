// Importing modules
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { AttachmentBuilder, User } from "discord.js";

export interface CardData {
    level: number;
    xp: number;
    position: number;
    color: string;
}

const WIDTH = 800;
const HEIGHT = 220;

// draws the flat rank card shown by /rank
async function rankCard(user: User, data: CardData) {
    const canvas = createCanvas(WIDTH, HEIGHT);
    const draw = canvas.getContext("2d");
    const accent = /^#[0-9a-f]{6}$/i.test(data.color) ? data.color : "#5865f2";
    const box = (x: number, y: number, width: number, height: number, radius: number, fill: string) => {
        draw.fillStyle = fill;
        draw.beginPath();
        draw.roundRect(x, y, width, height, radius);
        draw.fill();
    };
    box(0, 0, WIDTH, HEIGHT, 20, "#151619");

    // the card still works if the avatar cannot be downloaded
    const avatar = await loadImage(user.displayAvatarURL({ extension: "png", size: 128 })).catch(() => null);
    draw.save();
    draw.beginPath();
    draw.arc(110, 110, 70, 0, Math.PI * 2);
    draw.clip();
    if (avatar) draw.drawImage(avatar, 40, 40, 140, 140);
    else box(40, 40, 140, 140, 0, accent);
    draw.restore();

    // XP needed for this level and the next one
    const floor = data.level ** 2 * 100;
    const ceiling = (data.level + 1) ** 2 * 100;
    const progress = Math.min(1, Math.max(0, (data.xp - floor) / (ceiling - floor)));

    draw.fillStyle = "#e6e7e9";
    draw.font = "bold 36px sans-serif";
    draw.fillText(user.username.slice(0, 24), 215, 80);
    draw.fillStyle = "#9498a1";
    draw.font = "24px sans-serif";
    draw.fillText(`Level ${data.level}   Rank #${data.position}   ${data.xp} / ${ceiling} XP`, 215, 125);
    box(215, 150, 540, 22, 11, "#272a2f");
    if (progress > 0) box(215, 150, Math.max(22, 540 * progress), 22, 11, accent);

    return new AttachmentBuilder(await canvas.encode("png"), { name: "rank.png" });
}

export default rankCard;
