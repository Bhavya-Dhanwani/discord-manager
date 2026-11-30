// Importing modules
import express, { Express } from "express";
import compression from "compression";
import cors from "cors";
import helmet from "helmet";
import hpp from "hpp";
import cookieParser from "cookie-parser";
import morgan from "morgan";
import env from "../config/env.config.js";

// function to apply middlewares to the app
function applyMiddlewares(app: Express) {

    // applying middlewares
    app.use(compression());

    app.set("trust proxy", env.TRUST_PROXY);

    app.use(cors({ origin: env.CORS_ORIGIN.split(","), credentials: true }));

    // Discord avatars and server icons come from the Discord CDN
    app.use(helmet({
        contentSecurityPolicy: {
            directives: {
                imgSrc: ["'self'", "data:", "https:"],
                mediaSrc: ["'self'", "https://cdn.discordapp.com"],
                upgradeInsecureRequests: env.COOKIE_SECURE === "true" ? [] : null,
            },
        },
    }));

    app.use(hpp());

    app.use(cookieParser());

    // the secret part of an incoming webhook address never reaches the request log
    morgan.token("url", (req: express.Request) => (req.originalUrl ?? req.url).replace(/(\/api\/hooks\/[^/]+\/)[^/?]+/, "$1***"));
    app.use(morgan(env.NODE_ENV === "production" ? "combined" : "dev"));

    // picture and sound uploads are larger than any other request
    app.use(/^\/api\/bots\/[a-f0-9]+\/guilds\/\d+\/(assets|images)/, express.json({ limit: "4mb" }));

    app.use(express.json({ limit: "100kb" }));

    app.use(express.urlencoded({ extended: true, limit: "100kb" }));

}

export default applyMiddlewares;
