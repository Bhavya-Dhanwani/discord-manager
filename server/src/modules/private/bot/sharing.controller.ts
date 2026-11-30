// Importing modules
import { createHash, randomBytes } from "node:crypto";
import { Request, Response } from "express";
import { isValidObjectId } from "mongoose";
import Collaborator from "../../../shared/models/collaborator.model.js";
import User from "../../public/auth/user.lookup.js";
import BadRequest from "../../../shared/errors/BadRequest.error.js";
import NotFound from "../../../shared/errors/NotFound.error.js";
import Ok from "../../../shared/responses/Ok.response.js";
import Created from "../../../shared/responses/Created.response.js";
import { AREAS } from "../../../shared/constants/areas.constants.js";
import type { AuthenticatedRequest } from "../../public/auth/auth.types.js";

const LINK_DAYS = 7;
const MAX_PEOPLE = 25;
const hash = (token: string) => createHash("sha256").update(token).digest("hex");

// a fresh invite link secret and what is stored for it
function invite() {
    const token = randomBytes(32).toString("base64url");
    return { token, stored: { tokenHash: hash(token), expiresAt: new Date(Date.now() + LINK_DAYS * 86_400_000) } };
}

// class to handle who else may use the dashboard for a bot
class SharingController {
    private async find(req: Request, res: Response) {
        const id = String(req.params.personId);
        const person = isValidObjectId(id) ? await Collaborator.findOne({ _id: id, botId: res.locals.bot.id }) : null;
        if (!person) throw new NotFound("That person no longer has access");
        return person;
    }

    list = async (req: Request, res: Response) => {
        const people = await Collaborator.find({ botId: res.locals.bot.id }).sort({ email: 1 }).lean();
        return Ok(res, "Access fetched", {
            areas: AREAS,
            people: people.map((person) => ({
                id: String(person._id), email: person.email, full: person.full, areas: person.areas ?? {},
                guildIds: person.guildIds, accepted: Boolean(person.userId),
            })),
        });
    };

    add = async (req: Request, res: Response) => {
        const botId: string = res.locals.bot.id;
        const email = String(req.body.email).toLowerCase();
        if ((req as AuthenticatedRequest).user?.userId && await User.isEmailOf((req as AuthenticatedRequest).user!.userId!, email)) {
            throw new BadRequest("You already own this bot");
        }
        if (await Collaborator.exists({ botId, email })) throw new BadRequest("That email already has access. Change it in the list.");
        if (await Collaborator.countDocuments({ botId }) >= MAX_PEOPLE) throw new BadRequest(`You can share a bot with up to ${MAX_PEOPLE} people`);
        const { token, stored } = invite();
        await Collaborator.create({ botId, ...req.body, email, ...stored });
        return Created(res, "Invite created", { token });
    };

    update = async (req: Request, res: Response) => {
        const person = await this.find(req, res);
        person.set(req.body);
        person.markModified("areas");
        await person.save();
        return Ok(res, "Access saved");
    };

    // a new link, for when the old one expired or was lost
    renew = async (req: Request, res: Response) => {
        const person = await this.find(req, res);
        if (person.userId) throw new BadRequest("This person already joined");
        const { token, stored } = invite();
        person.set(stored);
        await person.save();
        return Ok(res, "New invite link created", { token });
    };

    remove = async (req: Request, res: Response) => {
        await (await this.find(req, res)).deleteOne();
        return Ok(res, "Access removed");
    };

    // the invited person opens the link while signed in with the invited email
    accept = async (req: AuthenticatedRequest, res: Response) => {
        const person = await Collaborator.findOne({ tokenHash: hash(String(req.body.token)), expiresAt: { $gt: new Date() } });
        const userId = req.user!.userId!;
        if (!person || !(await User.isEmailOf(userId, person.email))) {
            throw new BadRequest("This invite is not valid for your account. Sign in with the invited email, or ask for a new link.");
        }
        person.set({ userId, tokenHash: "", expiresAt: undefined });
        await person.save();
        return Ok(res, "You now have access");
    };
}

export default SharingController;
