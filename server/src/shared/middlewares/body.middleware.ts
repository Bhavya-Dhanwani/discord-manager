// Importing modules
import { Request, Response, NextFunction } from "express";
import type { ZodType } from "zod";
import BadRequest from "../errors/BadRequest.error.js";

// replaces the request body with its validated form, rejecting anything that does not fit
function validateBody(schema: ZodType) {
    return (req: Request, res: Response, next: NextFunction) => {
        const result = schema.safeParse(req.body ?? {});
        if (!result.success) {
            const issue = result.error.issues[0];
            throw new BadRequest(`${issue.path.join(".") || "body"}: ${issue.message}`);
        }
        req.body = result.data;
        next();
    };
}

export default validateBody;
