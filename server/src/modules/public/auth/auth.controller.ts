// Importing modules
import { Request, Response } from "express";
import { AuthenticatedRequest, SignupRequest, LoginRequest, SessionRequest } from "./auth.types.js";
import env from "../../../shared/config/env.config.js";
import UserDao from "../../../shared/dao/user.dao.js";
import SessionDao from "../../../shared/dao/session.dao.js";
import Conflict from "../../../shared/errors/Conflict.error.js";
import Unauthorized from "../../../shared/errors/Unauthorized.error.js";
import Created from "../../../shared/responses/Created.response.js";
import Ok from "../../../shared/responses/Ok.response.js";
import createSession from "../../../shared/utils/createSession.util.js";

// class to handle public authentication operations
class AuthController {
	userDao: UserDao;
	sessionDao: SessionDao;
	constructor() {
		// initializing the user dao
		this.userDao = new UserDao();

		// initializing the session dao
		this.sessionDao = new SessionDao();

	}

	// signup a new user
	signup = async (req: SignupRequest, res: Response) => {
		// getting the user from the request body
		const { name, email, password } = req.body;

		// rejecting duplicate accounts
		if (await this.userDao.findUserByEmail(email)) {
			throw new Conflict("An account with this email already exists");
		}

		// creating a new user using the user dao
		const user = await this.userDao.createUser({
			name,
			email,
			password,
			isVerified: true,
		});

		// creating session and tokens
		const { sanitizedUser, accessToken } = await createSession(
			user,
			res,
		);

		// returning the registered user with access token
		return Created(res, "User signed up successfully", {
			user: sanitizedUser,
			accessToken: accessToken,
		});
	};

	// login an existing user
	login = async (req: LoginRequest, res: Response) => {
		// getting the user from the request body
		const { email, password } = req.body;

		// finding the user using the user dao
		const user = await this.userDao.findUserByEmail(email);

		// same error for unknown email and wrong password, so accounts cannot be enumerated
		if (!user) {
			throw new Unauthorized("Invalid email or password");
		}

		// checking if the password is valid
		const userWithAuth = user as unknown as { comparePassword(password: string): Promise<boolean> };
		const isPasswordValid = await userWithAuth.comparePassword(password || "");

		// if the password is not valid, throw an unauthorized error
		if (!isPasswordValid) {
			throw new Unauthorized("Invalid email or password");
		}

		// creating session and tokens
		const { sanitizedUser, accessToken } = await createSession(
			user,
			res,
		);

		// returning the logged in user with access token
		return Ok(res, "User Logged in Successfully", {
			user: sanitizedUser,
			accessToken: accessToken,
		});
	};

	// get authenticated user profile
	me = async (req: AuthenticatedRequest, res: Response) => {
		// returning the authenticated user profile
		return Ok(res, "User profile fetched successfully", { user: req.user });
	};

	// refresh access token
	refresh = async (req: SessionRequest, res: Response) => {
		// getting the session and refresh token from the request
		const { session, refreshToken } = req;

		// checking if the session and refresh token are present
		if (!session || !refreshToken) {
			throw new Unauthorized("Session expired or invalid");
		}

		// getting the session id from the decoded session
		const sessionId = (session as unknown as Record<string, unknown>).sessionId as string;

		// finding the session in the database
		const dbSession = await this.sessionDao.findSessionByRefreshTokenandSessionId(refreshToken, sessionId);

		// checking if the session exists
		if (!dbSession) {
			throw new Unauthorized("Session expired or invalid");
		}

		// the stored session proves the token is live, so its signed payload names the user
		const dbUserId = session.userId;
		const user = await this.userDao.findUserById(dbUserId);

		// checking if the user exists
		if (!user) {
			throw new Unauthorized("Session expired or invalid");
		}

		// creating session and tokens
		const { sanitizedUser, accessToken } = await createSession(
			user,
			res,
		);

		// deleting the old session
		await this.sessionDao.deleteSessionByRefreshTokenandSessionId(refreshToken, sessionId);

		// returning the refreshed tokens
		return Ok(res, "Token refreshed successfully", {
			user: sanitizedUser,
			accessToken: accessToken,
		});
	};

	// logout user
	logout = async (req: SessionRequest, res: Response) => {
		// getting the session and refresh token from the request
		const { session, refreshToken } = req;

		// deleting the session if present
		if (refreshToken && session) {
			await this.sessionDao.deleteSessionByRefreshTokenandSessionId(refreshToken, session.sessionId);
		}

		// clearing the refresh token cookie
		res.clearCookie("refreshToken", { path: "/api/auth" });

		// returning success response
		return Ok(res, "Logged out successfully");
	};

	// logout user from all active sessions
	logoutAll = async (req: AuthenticatedRequest, res: Response) => {
		// getting the user id from the request
		const userId = (req.user?._id || req.user?.userId) as string;

		// deleting all sessions for the user
		await this.sessionDao.deleteSessionByUserId(userId);

		// clearing the refresh token cookie
		res.clearCookie("refreshToken", { path: "/api/auth" });

		// returning success response
		return Ok(res, "Logged out from all sessions successfully");
	};

}

export default AuthController;
