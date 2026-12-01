// Importing modules
import z from "zod";
import { DEFAULT_EVERYONE, EVERYDAY_PERMISSIONS, PERMISSION_KEYS } from "../constants/permissions.constants.js";
import { DEFAULT_FOOTER, DEFAULT_INTRO, DEFAULT_RULES } from "../constants/rules.constants.js";
import { MEMBER_STEPS, STEP_TYPES } from "../constants/commands.constants.js";
import { formsSchema, imageRef } from "./forms.schema.js";

// a Discord id
const id = z.string().regex(/^\d{17,20}$/, "Invalid Discord id");
const optionalId = id.or(z.literal("")).default("");
const idList = z.array(id).max(100).default([]);
// a short word usable as a command name
const slug = z.string().trim().toLowerCase().regex(/^[a-z0-9_-]{1,30}$/, "Use letters, numbers, - or _ (up to 30)");
const toggle = (value: boolean) => z.boolean().default(value);
const int = (min: number, max: number, value: number) => z.number().int().min(min).max(max).default(value);

/**
 * Every per-server setting. This is the single source of truth for defaults and limits,
 * used both when reading stored settings and when validating dashboard input.
 */
const guildConfigSchema = z.object({
    general: z.object({
        logChannelId: optionalId,
        // the full power role made by server setup
        ownerRoleId: optionalId,
        logVoice: toggle(false),
        logMessages: toggle(false),
        logServer: toggle(true),
        // kinds of log that are only recorded, not posted in the log channel, such as when another bot posts them
        quietLogs: z.array(z.enum(["moderation", "security", "voice", "members", "dashboard", "messages", "server"])).default([]),
    }).prefault({}),
    automod: z.object({
        enabled: toggle(false),
        bannedWords: z.array(z.string().trim().min(1).max(60)).max(500).default([]),
        blockInvites: toggle(true),
        blockLinks: toggle(false),
        maxMentions: int(0, 50, 5),
        spamMessages: int(0, 50, 6),
        spamSeconds: int(1, 60, 5),
        capsPercent: int(0, 100, 0),
        action: z.enum(["delete", "warn", "timeout"]).default("warn"),
        timeoutMinutes: int(1, 40320, 10),
        exemptRoleIds: idList,
        exemptChannelIds: idList,
    }).prefault({}),
    warnRules: z.object({
        timeoutAt: int(0, 100, 3),
        timeoutMinutes: int(1, 40320, 60),
        kickAt: int(0, 100, 5),
        banAt: int(0, 100, 7),
    }).prefault({}),
    security: z.object({
        // newcomers see only a few channels until they receive the verification role
        gate: toggle(false),
        unverifiedRoleId: optionalId,
        openChannelIds: idList,
        verifyMessageId: optionalId,
        antiNuke: toggle(true),
        nukeLimit: int(1, 50, 3),
        nukeSeconds: int(5, 600, 60),
        punishment: z.enum(["strip", "kick", "ban"]).default("strip"),
        trustedUserIds: idList,
        antiBot: toggle(true),
        allowedBotIds: idList,
        antiRaid: toggle(false),
        raidJoins: int(3, 100, 10),
        raidSeconds: int(5, 600, 30),
        minAccountAgeDays: int(0, 365, 0),
        raidMode: toggle(false),
        quarantineRoleId: optionalId,
        // the only channel quarantined members can see
        jailChannelId: optionalId,
        // tell staff when someone who joins looks like another account
        altAlerts: toggle(true),
    }).prefault({}),
    voice: z.object({
        enabled: toggle(false),
        hubChannelId: optionalId,
        categoryId: optionalId,
        nameTemplate: z.string().trim().min(1).max(80).default("{user}'s room"),
        userLimit: int(0, 99, 0),
        // the control panel in each room; an empty picture keeps the guide to the buttons
        panelImage: imageRef,
        panelTitle: z.string().trim().min(1).max(100).default("Your voice room"),
        panelText: z.string().trim().max(500).default(""),
        panelColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#5865f2"),
    }).prefault({}),
    xp: z.object({
        enabled: toggle(true),
        messageXp: int(0, 1000, 15),
        cooldownSeconds: int(0, 3600, 60),
        voiceXpPerMinute: int(0, 1000, 5),
        dailyXp: int(0, 10000, 50),
        announceChannelId: optionalId,
        ignoredChannelIds: idList,
        roleRewards: z.array(z.object({ level: z.number().int().min(1).max(1000), roleId: id })).max(50).default([]),
    }).prefault({}),
    tickets: z.object({
        enabled: toggle(true),
        categoryId: optionalId,
        staffRoleIds: idList,
        maxOpen: int(1, 10, 1),
        autoAssign: toggle(false),
        alertChannelId: optionalId,
        transcriptChannelId: optionalId,
        // the channel ticket threads are created under
        channelId: optionalId,
        panelTitle: z.string().trim().min(1).max(100).default("Support Center"),
        panelDescription: z.string().trim().min(1).max(1500).default("Need help? Pick the option that fits and a private ticket opens for you."),
        bannerUrl: imageRef,
        types: z.array(z.object({
            label: z.string().trim().min(1).max(40),
            emoji: z.string().trim().regex(/^(\p{Extended_Pictographic}\uFE0F?(\u200D\p{Extended_Pictographic}\uFE0F?)*)?$/u, "Use one emoji").default(""),
            description: z.string().trim().max(200).default(""),
            color: z.enum(["primary", "secondary", "success", "danger"]).default("primary"),
        })).min(1).max(5).default([
            { label: "General", emoji: "🎫", description: "Questions and anything else.", color: "primary" },
            { label: "Report", emoji: "🚨", description: "Rule breaking, problems or appeals.", color: "danger" },
        ]),
        transcripts: toggle(true),
        // each message in a ticket pings the other side: the opener and whoever claimed it
        notify: toggle(true),
        // quiet open tickets close themselves after this many hours; 0 turns it off
        autoCloseHours: int(0, 168, 6),
        autoCloseWarnMinutes: int(5, 720, 60),
        // how long a closed ticket waits for a review before its thread is removed
        unratedDeleteMinutes: int(1, 1440, 10),
    }).prefault({}),
    staff: z.object({
        reviewChannelId: optionalId,
        // forum with one worklog post per department
        workForumId: optionalId,
        // the lounges and other rooms every staff rank may use
        roomIds: idList,
        workPoints: int(1, 1000, 10),
        departments: z.array(z.object({
            name: z.string().trim().min(1).max(40),
            // ranks from lowest to highest
            roleIds: z.array(id).min(1).max(15),
            pointsPerRank: z.number().int().min(0).max(100000).default(100),
            // a role everyone holding any of these ranks gets, for what they all share
            baseRoleId: optionalId,
        })).max(15).default([]),
    }).prefault({}),
    teams: z.object({
        enabled: toggle(false),
        maxSize: int(2, 50, 5),
        threadChannelId: optionalId,
    }).prefault({}),
    onboarding: z.object({
        enabled: toggle(false),
        // where new members are greeted; the bot makes one when empty
        channelId: optionalId,
        title: z.string().trim().min(1).max(100).default("Welcome to {server}"),
        message: z.string().trim().min(1).max(1500).default("Hi {user}, glad you are here. Press the button below to set yourself up."),
        rules: z.string().trim().max(2000).default(""),
        autoRoleIds: idList,
        memberRoleId: optionalId,
        questions: z.array(z.object({
            question: z.string().trim().min(1).max(100),
            multiple: z.boolean().default(false),
            options: z.array(z.object({ label: z.string().trim().min(1).max(80), roleId: id })).min(1).max(25)
                .refine((list) => new Set(list.map((item) => item.roleId)).size === list.length, "Use each role once per question"),
        })).max(4).default([]),
    }).prefault({}),
    welcome: z.object({
        enabled: toggle(false),
        channelId: optionalId,
        content: z.string().trim().max(500).default("{user}"),
        title: z.string().trim().max(200).default("Welcome to {server}!"),
        message: z.string().trim().max(2000).default("Glad to have you, {name}. You are member #{count}."),
        color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#5b66f4"),
        // "guide" walks a newcomer through verifying; "simple" is one card with the words below
        layout: z.enum(["guide", "simple"]).default("guide"),
        image: z.enum(["card", "link", "none"]).default("card"),
        imageUrl: imageRef,
        // a message saved in the workspace to use instead of the fields above
        templateId: z.string().regex(/^([a-f0-9]{24})?$/).default(""),
        showAvatar: z.boolean().default(false),
        // adds the number of members to the welcome and goodbye messages
        showCount: z.boolean().default(false),
        footer: z.string().trim().max(200).default(""),
        dmEnabled: z.boolean().default(false),
        dmMessage: z.string().trim().max(2000).default("Welcome to {server}, {name}!"),
        goodbyeEnabled: z.boolean().default(false),
        goodbyeChannelId: optionalId,
        goodbyeMessage: z.string().trim().max(1000).default("{name} left {server}."),
    }).prefault({}),
    profiles: z.object({
        enabled: toggle(false),
        // where profile cards are posted; empty keeps them private to the dashboard and /profile
        channelId: optionalId,
        roleId: optionalId,
        title: z.string().trim().min(1).max(100).default("Meet {name}"),
        // the Start chat button on a card, and where its private threads are made
        chat: toggle(true),
        chatChannelId: optionalId,
        // who may bring more people into a chat, and how many one chat holds
        chatAdd: z.enum(["everyone", "starter"]).default("everyone"),
        chatMax: int(2, 50, 10),
        color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#9b59b6"),
        questions: z.array(z.object({
            label: z.string().trim().min(1).max(45),
            hint: z.string().trim().max(100).default(""),
            long: z.boolean().default(false),
            required: z.boolean().default(true),
        })).min(1).max(5).default([
            { label: "What should we call you?", hint: "", long: false, required: true },
            { label: "Tell us about yourself", hint: "", long: true, required: false },
        ]),
    }).prefault({}),
    clock: z.object({
        enabled: toggle(false),
        timezone: z.string().trim().max(60).default("UTC").refine((zone) => {
            try {
                new Intl.DateTimeFormat("en-GB", { timeZone: zone });
                return true;
            } catch {
                return false;
            }
        }, "Use a time zone such as Asia/Kolkata"),
        // voice channels whose names show the time, date or member count
        channels: z.array(z.object({ id, template: z.string().trim().min(1).max(80) })).max(10).default([]),
    }).prefault({}),
    rules: z.object({
        title: z.string().trim().min(1).max(200).default(":rules: Server rules"),
        intro: z.string().trim().max(2000).default(DEFAULT_INTRO),
        color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#5b66f4"),
        sections: z.array(z.object({
            title: z.string().trim().min(1).max(200),
            text: z.string().trim().min(1).max(3800),
            color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#5b66f4"),
            image: imageRef,
        })).max(12).default(DEFAULT_RULES.map((section) => ({ ...section, image: "" }))),
        footer: z.string().trim().max(1500).default(DEFAULT_FOOTER),
        // a picture at the top of the rule book
        image: imageRef,
        // where the rules were posted, so posting again edits the same messages
        channelId: optionalId,
        messageIds: z.array(id).max(20).default([]),
    }).prefault({}),
    forms: formsSchema,
    // slash commands built in the dashboard
    commands: z.object({
        list: z.array(z.object({
            name: z.string().trim().toLowerCase().regex(/^[a-z0-9_-]{1,32}$/, "Use up to 32 letters, numbers, - or _"),
            description: z.string().trim().min(1).max(100),
            title: z.string().trim().max(100).default(""),
            reply: z.string().trim().max(1800).default(""),
            color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#5b66f4"),
            private: z.boolean().default(false),
            channelId: optionalId,
            target: z.enum(["self", "member"]).default("self"),
            giveRoleIds: idList,
            removeRoleIds: idList,
            toggle: z.boolean().default(false),
            allowedRoleIds: idList,
            allowedUserIds: idList,
            // empty means the command works everywhere
            channelIds: idList,
            cooldownSeconds: z.number().int().min(0).max(86400).default(0),
            // when set, the command asks for text under this label and fills it in as {text}
            input: z.string().trim().max(100).default(""),
            steps: z.array(z.object({
                type: z.enum(STEP_TYPES),
                text: z.string().trim().max(1800).default(""),
                amount: z.number().int().min(-1000000).max(1000000).default(0),
                channelId: optionalId,
                // for form results: how to show them, and an optional role to narrow them to
                format: z.enum(["view", "csv", "html"]).default("view"),
                roleId: optionalId,
            })).max(10).default([]),
        }).refine((item) => item.target === "member" || !item.steps.some((step) => MEMBER_STEPS.includes(step.type)),
            "Moderation and voice actions need the command to act on a member you choose")).max(25).default([])
            .refine((list) => new Set(list.map((item) => item.name)).size === list.length, "Two commands share a name"),
    }).prefault({}),
    community: z.object({
        prefix: z.string().trim().max(3).default("!"),
        customCommands: z.array(z.object({ name: slug, value: z.string().trim().min(1).max(1800) })).max(100).default([]),
        verifyRoleId: optionalId,
        verifyText: z.string().trim().max(1000).default("Welcome to our server! To protect the community and unlock every channel, please verify your account with the button below."),
        verifyImage: imageRef,
    }).prefault({}),
    audio: z.object({
        music: toggle(false),
        recording: toggle(false),
        sounds: z.array(z.object({ name: slug, value: z.url({ protocol: /^https?$/ }).max(500) })).max(25).default([]),
    }).prefault({}),
    // what server setup may build, and what the owner chose to call it
    setup: z.object({
        // channels, roles and steps the owner does not want
        skip: z.array(z.string().max(40)).max(60).default([]),
        names: z.record(z.string().max(40), z.string().trim().min(1).max(80)).default({}),
        startup: z.string().trim().max(2000).default("Welcome to **{server}**!\n\n📜 Read the rules in {rules}.\n💬 Say hello in {general}.\n🎫 Need help? Open a ticket in {support}.\n🔊 Join a voice channel and hang out.\n\nHave fun!"),
        startupMessageId: optionalId,
        startupImage: imageRef,
    }).prefault({}),
    // everyday features anyone may use; staff powers can never be listed here
    everyone: z.array(z.enum(EVERYDAY_PERMISSIONS)).default([...DEFAULT_EVERYONE]),
    permissions: z.array(z.object({
        targetId: id,
        type: z.enum(["role", "user"]),
        // settings saved before a permission was retired still load
        allow: z.preprocess((list) => (Array.isArray(list) ? list.filter((key) => key !== "voice.rooms") : list), z.array(z.union([z.enum(PERMISSION_KEYS), z.templateLiteral(["cmd.", z.string().regex(/^[a-z0-9_-]{1,32}$/)])]))),
    })).max(200).default([]),
});

export type GuildConfig = z.infer<typeof guildConfigSchema>;
export default guildConfigSchema;
