// Importing modules
import z from "zod";

const optionalId = z.string().regex(/^(\d{17,20})?$/, "Invalid Discord id").default("");
// empty, an uploaded picture, or an https link
const imageRef = z.string().trim().max(500).regex(/^(img:[a-f0-9]{24}|https:\/\/\S+)?$/, "Use an https link or an uploaded picture").default("");
const key = z.string().regex(/^[a-z0-9]{4,12}$/);

export const QUESTION_TYPES = ["short", "long", "number", "choice", "multi", "dropdown", "yesno", "picture"] as const;

// the most options Discord shows for each kind of question that has them
const OPTION_LIMITS: Partial<Record<typeof QUESTION_TYPES[number], number>> = { choice: 10, multi: 10, dropdown: 25 };

const questionSchema = z.object({
    id: key,
    type: z.enum(QUESTION_TYPES),
    label: z.string().trim().min(1, "Every question needs its text").max(45),
    hint: z.string().trim().max(100).default(""),
    required: z.boolean().default(true),
    options: z.array(z.string().trim().min(1).max(100)).max(25).default([]),
    // checks on written answers; 0 and empty mean no check
    minLength: z.number().int().min(0).max(1000).default(0),
    maxLength: z.number().int().min(0).max(1000).default(0),
    pattern: z.string().max(300).default("").refine((value) => {
        try {
            return Boolean(new RegExp(value));
        } catch {
            return false;
        }
    }, "That pattern is not a valid regular expression"),
    // the whole answer matches, some part of it matches, or no part of it may
    patternMode: z.enum(["whole", "part", "without"]).default("whole"),
    ignoreCase: z.boolean().default(true),
    patternError: z.string().trim().max(150).default(""),
}).refine((item) => {
    const longest = item.type === "long" ? 1000 : 200;
    return item.minLength <= (item.maxLength || longest) && item.minLength <= longest;
}, "The shortest length is more than the longest (200 for short answers, 1000 for paragraphs)").refine((item) => {
    const most = OPTION_LIMITS[item.type];
    return !most || (item.options.length >= 2 && item.options.length <= most && new Set(item.options).size === item.options.length);
}, "Give 2 or more different options: up to 10, or 25 for a drop-down");

// what approving and rejecting do, when answers are reviewed
const reviewSchema = z.object({
    approveLabel: z.string().trim().min(1).max(80).default("Approve"),
    rejectLabel: z.string().trim().min(1).max(80).default("Reject"),
    // roles that may decide, besides those with the bot permission
    reviewerRoleIds: z.array(z.string().regex(/^\d{17,20}$/)).max(50).default([]),
    askReason: z.enum(["never", "reject", "always"]).default("never"),
    notify: z.boolean().default(true),
    approveMessage: z.string().trim().max(1000).default("Your answers to **{form}** in **{server}** were approved."),
    rejectMessage: z.string().trim().max(1000).default("Your answers to **{form}** in **{server}** were rejected."),
    removeRoleId: optionalId,
    rejectRoleId: optionalId,
    announceChannelId: optionalId,
    announceMessage: z.string().trim().max(1000).default("Welcome {user}, accepted through **{form}**!"),
}).prefault({});

const formSchema = z.object({
    id: key,
    name: z.string().trim().min(1, "Name the form").max(45),
    title: z.string().trim().max(200).default(""),
    description: z.string().trim().max(1500).default(""),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#5b66f4"),
    image: imageRef,
    thumbnail: imageRef,
    buttonLabel: z.string().trim().min(1).max(80).default("Fill in the form"),
    buttonEmoji: z.string().trim().regex(/^(\p{Extended_Pictographic}️?(‍\p{Extended_Pictographic}️?)*)?$/u, "Use one emoji").default("📝"),
    buttonStyle: z.enum(["primary", "secondary", "success", "danger"]).default("primary"),
    links: z.array(z.object({ label: z.string().trim().min(1).max(80), url: z.url({ protocol: /^https$/ }).max(500) })).max(4).default([]),
    // the form channel, where the form is posted
    channelId: optionalId,
    // members only press the button there; they cannot write
    lockChannel: z.boolean().default(true),
    resultsChannelId: optionalId,
    open: z.boolean().default(true),
    once: z.boolean().default(false),
    allowedRoleIds: z.array(z.string().regex(/^\d{17,20}$/)).max(50).default([]),
    // given on sending, or on approval when answers are reviewed
    giveRoleId: optionalId,
    review: z.boolean().default(false),
    reviewing: reviewSchema,
    thanks: z.string().trim().max(500).default("Thanks, your answers were sent."),
    questions: z.array(questionSchema).min(1, "Add a question").max(20)
        .refine((list) => new Set(list.map((item) => item.id)).size === list.length, "Two questions share an id"),
    messageId: optionalId,
});

const formsSchema = z.object({
    list: z.array(formSchema).max(20).default([])
        .refine((list) => new Set(list.map((item) => item.id)).size === list.length, "Two forms share an id"),
}).prefault({});

export type Form = z.infer<typeof formSchema>;
export type FormQuestion = Form["questions"][number];

export { imageRef, formsSchema };
