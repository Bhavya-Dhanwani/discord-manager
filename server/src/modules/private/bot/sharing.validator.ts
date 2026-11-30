// Importing modules
import { z } from "zod";
import { AREA_KEYS } from "../../../shared/constants/areas.constants.js";

const access = {
    full: z.boolean().default(false),
    areas: z.partialRecord(z.enum(AREA_KEYS), z.enum(["view", "manage"])).default({}),
    guildIds: z.array(z.string().regex(/^\d{17,20}$/)).max(100).default([]),
};
const something = (value: { full: boolean; areas: object }) => value.full || Object.keys(value.areas).length > 0;
const message = "Give full access or pick at least one area";

const inviteSchema = z.object({ email: z.email().max(200), ...access }).refine(something, message);
const accessSchema = z.object(access).refine(something, message);
const acceptSchema = z.object({ token: z.string().min(20).max(100) });

export { inviteSchema, accessSchema, acceptSchema };
