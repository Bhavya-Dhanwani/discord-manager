// Importing modules
import express from "express";
import healthRouter from "./health.router.js";
import authRouter from "../../modules/public/auth/auth.router.js";
import hooksRouter from "../../modules/public/hooks/hooks.router.js";
import botRouter from "../../modules/private/bot/bot.router.js";

// making the router
const router = express.Router();

// mounting the public routers
router.use("/health", healthRouter);
router.use("/auth", authRouter);
router.use("/hooks", hooksRouter);

// mounting the private routers
router.use("/bots", botRouter);

// exporting the router
export default router;
