// Importing modules
import env from "../config/env.config.js";

export const EXPIRY = {
    ACCESS_TOKEN: "15m",
    REFRESH_TOKEN: "7d",
} as const;

export const COOKIE_EXPIRY_TIME = 7 * 24 * 60 * 60 * 1000;

// strict same-site cookie scoped to the auth routes, so other sites cannot use it
export const REFRESH_TOKEN_COOKIE_OPTIONS = {
    httpOnly: true,
    secure: env.NODE_ENV === "production" && env.COOKIE_SECURE === "true",
    sameSite: "strict" as const,
    path: "/api/auth",
    maxAge: COOKIE_EXPIRY_TIME,
};
