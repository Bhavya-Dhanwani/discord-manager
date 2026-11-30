// Importing modules
import { config } from "dotenv";
import z from "zod";
import envConstants from "../constants/env.constants.js";

// loading environment variables
config();

// defining the schema for environment variables; secrets have no defaults on purpose
const envSchema = z.object({
    PORT: z.coerce.number().default(envConstants.PORT),
    NODE_ENV: z.enum(["development", "production", "test"]).default(envConstants.NODE_ENV),
    MONGO_URI: z.string().default(envConstants.MONGO_URI),
    // Render says what the public address is, so it need not be typed there
    CORS_ORIGIN: z.string().default(process.env.RENDER_EXTERNAL_URL ?? envConstants.CORS_ORIGIN),
    ACCESS_TOKEN_SECRET: z.string().min(32),
    REFRESH_TOKEN_SECRET: z.string().min(32),
    ENCRYPTION_KEY: z.string().regex(/^[0-9a-fA-F]{64}$/, "must be 64 hex characters"),
    // set to "false" only when serving production over plain http on a private network
    COOKIE_SECURE: z.enum(["true", "false"]).default("true"),
    // number of reverse proxies in front of the app, needed for correct rate limiting
    TRUST_PROXY: z.coerce.number().default(0),
    // comma separated account emails that may use music and recording, and any log database address
    OWNER_EMAILS: z.string().default(""),
    // used for music and recording
    FFMPEG_PATH: z.string().default(envConstants.FFMPEG_PATH),
});

// parsing and validating environment variables
const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
    console.error("Invalid environment variables (run `npm run setup`):", parsedEnv.error.flatten().fieldErrors);
    process.exit(1);
}

// getting the validated environment variables
const env = parsedEnv.data;

export default env;
