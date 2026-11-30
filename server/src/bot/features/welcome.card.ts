// Importing modules
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { AttachmentBuilder, GuildMember } from "discord.js";

const WIDTH = 900;
const HEIGHT = 340;

// the picture greeting a new member: their avatar, name and member number
async function welcomeImage(member: GuildMember, color: string) {
    const canvas = createCanvas(WIDTH, HEIGHT);
    const draw = canvas.getContext("2d");
    draw.fillStyle = "#121419";
    draw.beginPath();
    draw.roundRect(0, 0, WIDTH, HEIGHT, 24);
    draw.fill();
    draw.fillStyle = color;
    draw.fillRect(0, 0, WIDTH, 10);

    // the card still works if the avatar cannot be downloaded
    const avatar = await loadImage(member.displayAvatarURL({ extension: "png", size: 256 })).catch(() => null);
    draw.beginPath();
    draw.arc(WIDTH / 2, 116, 76, 0, Math.PI * 2);
    draw.fill();
    draw.save();
    draw.beginPath();
    draw.arc(WIDTH / 2, 116, 69, 0, Math.PI * 2);
    draw.clip();
    draw.fillStyle = "#272a2f";
    draw.fillRect(WIDTH / 2 - 69, 47, 138, 138);
    if (avatar) draw.drawImage(avatar, WIDTH / 2 - 69, 47, 138, 138);
    draw.restore();

    draw.textAlign = "center";
    draw.fillStyle = "#eceef3";
    draw.font = "bold 40px sans-serif";
    draw.fillText(`Welcome, ${member.displayName}`.slice(0, 40), WIDTH / 2, 250);
    draw.fillStyle = "#8e95a5";
    draw.font = "24px sans-serif";
    draw.fillText(`Member #${member.guild.memberCount} of ${member.guild.name}`.slice(0, 60), WIDTH / 2, 295);

    return new AttachmentBuilder(await canvas.encode("png"), { name: "welcome.png" });
}

export default welcomeImage;
