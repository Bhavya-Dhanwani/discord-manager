// Importing modules
import express from "express";
import rateLimit from "express-rate-limit";
import AuthController from "./auth.controller.js";
import { signupValidators, loginValidators } from "./auth.validator.js";
import authMiddleware from "../../../shared/middlewares/auth.middleware.js";
import refreshMiddleware from "../../../shared/middlewares/refresh.middleware.js";

// making the router
const router = express.Router();

// slowing down password guessing and mass sign-ups
const credentialLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false });

// creating a auth controller instance
const authController = new AuthController();

/*
    @route POST /api/auth/signup
    @desc Signup user
    @access Public
*/
router.post("/signup", credentialLimiter, signupValidators, authController.signup);

/*
    @route POST /api/auth/login
    @desc Login user
    @access Public
*/
router.post("/login", credentialLimiter, loginValidators, authController.login);

/*
    @route GET /api/auth/me
    @desc Get authenticated user profile
    @access Private
*/
router.get("/me", authMiddleware, authController.me);

/*
    @route POST /api/auth/refresh
    @desc Refresh access token
    @access Public
*/
router.post("/refresh", refreshMiddleware, authController.refresh);

/*
    @route POST /api/auth/logout
    @desc Logout user
    @access Public
*/
router.post("/logout", refreshMiddleware, authController.logout);

/*
    @route POST /api/auth/logoutall
    @desc Logout user from all active sessions
    @access Private
*/
router.post("/logoutall", authMiddleware, authController.logoutAll);

// exporting the router
export default router;
