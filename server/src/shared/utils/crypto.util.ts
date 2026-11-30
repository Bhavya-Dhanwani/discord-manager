// Importing modules
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import env from "../config/env.config.js";

const ALGORITHM = "aes-256-gcm";

// function to hash a high-entropy secret such as a refresh token
function sha256(value: string) {
    return createHash("sha256").update(value).digest("hex");
}

// function to encrypt a secret for storage, returns iv.tag.ciphertext
function encrypt(plain: string) {
    const iv = randomBytes(12);
    const cipher = createCipheriv(ALGORITHM, Buffer.from(env.ENCRYPTION_KEY, "hex"), iv);
    const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
    return [iv, cipher.getAuthTag(), data].map((part) => part.toString("base64")).join(".");
}

// function to decrypt a stored secret, throws if it was tampered with
function decrypt(payload: string) {
    const [iv, tag, data] = payload.split(".").map((part) => Buffer.from(part, "base64"));
    const decipher = createDecipheriv(ALGORITHM, Buffer.from(env.ENCRYPTION_KEY, "hex"), iv, { authTagLength: 16 });
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}

export { sha256, encrypt, decrypt };
