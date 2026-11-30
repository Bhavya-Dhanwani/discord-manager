// Creates .env with fresh random secrets. Never overwrites an existing .env.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";

const secret = () => randomBytes(32).toString("hex");
const file = new URL("../.env", import.meta.url);

try {
    writeFileSync(file, [
        "PORT=5000",
        "NODE_ENV=development",
        "MONGO_URI=mongodb://localhost:27017/discord-manager",
        "CORS_ORIGIN=http://localhost:5173",
        `ACCESS_TOKEN_SECRET=${secret()}`,
        `REFRESH_TOKEN_SECRET=${secret()}`,
        "# 64 hex characters. Encrypts stored bot tokens. Losing it means re-adding every bot.",
        `ENCRYPTION_KEY=${secret()}`,
        "",
    ].join("\n"), { flag: "wx" });
    console.log("Created .env");
} catch (error) {
    if (error.code !== "EEXIST") throw error;
    console.log(".env already exists, left unchanged");
}
