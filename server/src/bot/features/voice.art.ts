// Importing modules
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { Client } from "discord.js";
import logger from "../../shared/config/logger.config.js";

export interface Control {
    action: string;
    label: string;
    hint: string;
    icon: string;
    fallback: string;
}

// the panel grid, row by row; the guide picture and the buttons are both built from this
export const CONTROLS: Control[][] = [
    [
        { action: "togglelock", label: "Lock", hint: "Open or close", icon: "lock", fallback: "🔒" },
        { action: "togglehide", label: "Hide", hint: "Show or hide", icon: "eye-off", fallback: "👁️" },
        { action: "togglechat", label: "Chat", hint: "On or off", icon: "message-square", fallback: "💬" },
        { action: "limit", label: "Limit", hint: "Max members", icon: "users", fallback: "👥" },
    ],
    [
        { action: "name", label: "Rename", hint: "New name", icon: "pencil", fallback: "✏️" },
        { action: "status", label: "Status", hint: "Set a note", icon: "activity", fallback: "📝" },
        { action: "askregion", label: "Region", hint: "Voice server", icon: "globe", fallback: "🌍" },
        { action: "togglesound", label: "Sounds", hint: "Soundboard", icon: "volume-x", fallback: "🔊" },
    ],
    [
        { action: "pick-invite", label: "Invite", hint: "Send an invite", icon: "user-plus", fallback: "📨" },
        { action: "pick-trust", label: "Trust", hint: "Always allow", icon: "user-check", fallback: "✅" },
        { action: "pick-untrust", label: "Untrust", hint: "Remove trust", icon: "user-minus", fallback: "➖" },
        { action: "pick-transfer", label: "Transfer", hint: "New owner", icon: "crown", fallback: "👑" },
    ],
    [
        { action: "pick-kick", label: "Kick", hint: "Disconnect", icon: "phone-off", fallback: "📴" },
        { action: "pick-block", label: "Block", hint: "Keep out", icon: "ban", fallback: "⛔" },
        { action: "pick-unblock", label: "Unblock", hint: "Let back in", icon: "user-round-check", fallback: "🔓" },
        { action: "askdelete", label: "Delete", hint: "Remove room", icon: "trash-2", fallback: "🗑️" },
    ],
];

// icons that replace the normal one while a toggle is active
export const ACTIVE_ICONS = { togglelock: "lock-open", togglehide: "eye", togglechat: "message-square-off", togglesound: "volume-2" } as const;

const iconFolder = path.join(path.dirname(createRequire(import.meta.url).resolve("lucide-static/package.json")), "icons");

// one line icon as a picture in the given colour
export async function drawableIcon(name: string, colour: string, size: number) {
    const svg = (await readFile(path.join(iconFolder, `${name}.svg`), "utf8"))
        .replaceAll("currentColor", colour)
        .replace(/width="24"/, `width="${size}"`)
        .replace(/height="24"/, `height="${size}"`);
    return loadImage(Buffer.from(svg));
}

let guide: Promise<Buffer> | undefined;

// a flat picture explaining every button, laid out in the same grid as the buttons
function guideImage() {
    guide ??= (async () => {
        const [width, height, gap] = [260, 108, 12];
        const canvas = createCanvas(width * 4 + gap * 5, height * 4 + gap * 5);
        const draw = canvas.getContext("2d");
        draw.fillStyle = "#111214";
        draw.fillRect(0, 0, canvas.width, canvas.height);
        for (const [rowIndex, row] of CONTROLS.entries()) {
            for (const [index, control] of row.entries()) {
                const x = gap + index * (width + gap);
                const y = gap + rowIndex * (height + gap);
                draw.fillStyle = "#1e1f24";
                draw.beginPath();
                draw.roundRect(x, y, width, height, 16);
                draw.fill();
                const colour = control.action === "askdelete" ? "#f0655d" : "#8b95ff";
                draw.drawImage(await drawableIcon(control.icon, colour, 44), x + 20, y + 32, 44, 44);
                draw.fillStyle = "#f2f3f5";
                draw.font = "bold 30px sans-serif";
                draw.fillText(control.label, x + 82, y + 50);
                draw.fillStyle = "#a0a4ad";
                draw.font = "20px sans-serif";
                draw.fillText(control.hint, x + 82, y + 80);
            }
        }
        return canvas.encode("png");
    })();
    return guide;
}

const uploads = new WeakMap<Client, Promise<Map<string, string>>>();

/**
 * The bot's own button icons, uploaded to its application once and reused. If Discord refuses,
 * the map stays empty and the buttons fall back to standard emoji.
 */
function buttonEmojis(client: Client<true>) {
    let found = uploads.get(client);
    if (!found) {
        found = (async () => {
            const ids = new Map<string, string>();
            const existing = await client.application.emojis.fetch();
            const names = [...CONTROLS.flat().map((control) => control.icon), ...Object.values(ACTIVE_ICONS)];
            for (const icon of new Set(names)) {
                const name = `room_${icon.replaceAll("-", "_")}`.slice(0, 32);
                let emoji = existing.find((item) => item.name === name);
                if (!emoji) {
                    const canvas = createCanvas(128, 128);
                    canvas.getContext("2d").drawImage(await drawableIcon(icon, "#e8e9ec", 112), 8, 8, 112, 112);
                    emoji = await client.application.emojis.create({ name, attachment: await canvas.encode("png") });
                }
                ids.set(icon, emoji.id);
            }
            return ids;
        })().catch((error) => {
            logger.warn({ err: error }, "Could not prepare room button icons");
            uploads.delete(client);
            return new Map<string, string>();
        });
        uploads.set(client, found);
    }
    return found;
}

export { guideImage, buttonEmojis };
