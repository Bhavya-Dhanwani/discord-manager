// Importing modules
import { Request, Response, NextFunction } from "express";
import { DiscordAPIError } from "discord.js";
import logger from "../config/logger.config.js";

// function to handle errors in the application
function errorHandler(err: Error & { statusCode?: number }, req: Request, res: Response, next: NextFunction) {

    // Discord refusing an action (missing permission, role too high) is the caller's problem, not a crash
    const isDiscordError = err instanceof DiscordAPIError;
    const status = isDiscordError ? 400 : err.statusCode || (err as { status?: number }).status || 500;

    // logging only unexpected failures
    if (status >= 500) logger.error(err);

    // never leaking internal error details to the client
    const message = isDiscordError ? `Discord refused: ${err.message}` : status >= 500 ? "Internal Server Error" : err.message;

    // sending the error response with status code and message
    return res.status(status).json({ success: false, status, message });

}

export default errorHandler;
