// Importing modules
import Session from "../models/sessions.model.js";
import { sha256 } from "../utils/crypto.util.js";

// class to handle session data access operations
class SessionDao {

    SessionModel: typeof Session;

    constructor() {
        // initializing the session model
        this.SessionModel = Session;
    }

    // function to create a new session
    async createSession(sessionData: Record<string, unknown>) {
        // only a hash of the refresh token is stored
        const session = await this.SessionModel.create({ ...sessionData, refreshToken: sha256(String(sessionData.refreshToken)) });
        return session;
    }

    // function to find a session by refresh token
    async findSessionByRefreshTokenandSessionId(refreshToken: string, sessionId: string) {
        return await this.SessionModel.findOne({
            refreshToken: sha256(refreshToken),
            _id: sessionId
        }).populate("userId", "-password -__v");
    }

    // function to delete a session by refresh token
    async deleteSessionByRefreshTokenandSessionId(refreshToken: string, sessionId: string) {
        return await this.SessionModel.findOneAndDelete({
            refreshToken: sha256(refreshToken),
            _id: sessionId
        });
    }

    async deleteSessionByUserId(userId: string) {
        return await this.SessionModel.deleteMany({
            userId: userId
        });
    }

    async updateSessionByRefreshTokenandSessionId(refreshToken: string, sessionId: string, updateData: Record<string, unknown>) {
        return await this.SessionModel.findOneAndUpdate({
            refreshToken: sha256(refreshToken),
            _id: sessionId
        }, updateData, { returnDocument: "after" });
    }

    async findById(id: string) {
        return await this.SessionModel.findById(id).populate("userId");
    }
}

export default SessionDao;
