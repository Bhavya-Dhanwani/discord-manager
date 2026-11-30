// Importing modules
import { Request, Response } from "express";
import { ChannelType, Guild, PermissionFlagsBits } from "discord.js";
import { isValidObjectId } from "mongoose";
import Case from "../../../shared/models/case.model.js";
import Ticket from "../../../shared/models/ticket.model.js";
import TempRoom from "../../../shared/models/tempRoom.model.js";
import Member from "../../../shared/models/member.model.js";
import Staff from "../../../shared/models/staff.model.js";
import Team from "../../../shared/models/team.model.js";
import Ok from "../../../shared/responses/Ok.response.js";
import Created from "../../../shared/responses/Created.response.js";
import NotFound from "../../../shared/errors/NotFound.error.js";
import BadRequest from "../../../shared/errors/BadRequest.error.js";
import { BOT_PERMISSIONS } from "../../../shared/constants/permissions.constants.js";
import configStore from "../../../bot/core/config.store.js";
import logEvent from "../../../bot/core/log.service.js";
import listAccounts from "../../../bot/features/accounts.js";
import { Access, allows, SECTION_AREAS } from "../../../shared/constants/areas.constants.js";
import Forbidden from "../../../shared/errors/Forbidden.error.js";
import syncViewers from "../../../bot/features/viewers.js";
import { isReserved, registerCommands } from "../../../bot/commands/index.js";
import { SAPPHIRE_ID, WICK_ID } from "../../../shared/constants/partners.constants.js";
import { STAFF_STEPS } from "../../../shared/constants/commands.constants.js";
import staffBoard from "../../../bot/features/ticket.stats.js";
import { BOARD_KEYS } from "../../../bot/features/xp.service.js";
import levelFor from "../../../bot/features/xp.rules.js";
import type { BotServices } from "../../../bot/core/services.js";
import { botMayUseAudio, isPlatformOwner } from "../../../shared/utils/platformOwner.util.js";
import { logsFor } from "../../../shared/dao/database.store.js";
import type { AuthenticatedRequest } from "../../public/auth/auth.types.js";

// class to handle the settings and data of one server
// the most log entries one export holds; the rest follow in the next export
const EXPORT_LIMIT = 20_000;

const readLogs = (botId: string) => logsFor(botId).catch(() => {
    throw new BadRequest("This bot's log database cannot be reached. Check its address on the Your bots page.");
});

const mayToggleAudio = async (req: Request, botId: string) =>
    await isPlatformOwner((req as AuthenticatedRequest).user?.userId) && botMayUseAudio(botId);

class GuildController {
    // the server and bot services resolved by guildAccess
    private context(res: Response) {
        return { guild: res.locals.guild as Guild, services: res.locals.services as BotServices };
    }

    // headline numbers, setup warnings and the pick lists used across the dashboard
    overview = async (req: Request, res: Response) => {
        const { guild, services } = this.context(res);
        const where = { botId: services.botId, guildId: guild.id };
        const [openTickets, warnings, rooms, activity] = await Promise.all([
            Ticket.countDocuments({ ...where, status: "open" }),
            Case.countDocuments({ ...where, type: "warn", active: true }),
            TempRoom.countDocuments(where),
            logsFor(services.botId).then((model) => model.find(where).sort({ createdAt: -1 }).limit(8).lean()).catch(() => []),
        ]);

        const access = res.locals.access as Access;
        const me = guild.members.me!;
        const problems: string[] = [];
        for (const permission of ["ViewAuditLog", "ManageRoles", "ManageChannels", "ManageGuild", "ManageGuildExpressions", "ManageThreads", "CreatePrivateThreads", "BanMembers", "KickMembers", "ModerateMembers", "ManageMessages", "MoveMembers"] as const) {
            if (!me.permissions.has(PermissionFlagsBits[permission])) problems.push(`The bot is missing the ${permission} permission.`);
        }
        if (me.roles.highest.position < guild.roles.highest.position) {
            problems.push("Move the bot's role to the top of the role list so security can act on everyone.");
        }

        const present = (id: string) => guild.members.fetch(id).then(() => true, () => false);
        const [wick, sapphire] = await Promise.all([present(WICK_ID), present(SAPPHIRE_ID)]);

        return Ok(res, "Overview fetched", {
            partners: { wick, sapphire },
            audio: await mayToggleAudio(req, services.botId),
            name: guild.name,
            iconUrl: guild.iconURL({ size: 128 }),
            inviteUrl: `https://discord.com/oauth2/authorize?client_id=${guild.client.user.id}&scope=bot+applications.commands&permissions=8&guild_id=${guild.id}`,
            stats: { members: guild.memberCount, openTickets, warnings, tempRooms: rooms },
            problems,
            activity: allows(access, "activity", "view") ? activity : [],
            access: { owner: access.owner, full: access.full, areas: access.areas },
            roles: [...guild.roles.cache.values()]
                .filter((role) => role.id !== guild.id)
                .sort((a, b) => b.position - a.position)
                .map((role) => ({ id: role.id, name: role.name, color: role.hexColor, assignable: role.editable && !role.managed })),
            channels: [...guild.channels.cache.values()]
                .filter((channel) => !channel.isThread())
                .sort((a, b) => ("rawPosition" in a ? a.rawPosition : 0) - ("rawPosition" in b ? b.rawPosition : 0))
                .map((channel) => ({
                    id: channel.id,
                    name: channel.name,
                    parentId: channel.parentId,
                    // forums hold posts rather than messages, so they are not offered where a text channel is needed
                    type: channel.type === ChannelType.GuildCategory ? "category" : channel.isVoiceBased() ? "voice"
                        : channel.type === ChannelType.GuildForum || channel.type === ChannelType.GuildMedia ? "forum" : "text",
                })),
            botPermissions: {
                ...BOT_PERMISSIONS,
                // each of the server's own commands has a permission of its own
                ...Object.fromEntries((await configStore.get(services.botId, guild.id)).commands.list.map((item) => [`cmd.${item.name}`, `Use /${item.name}`])),
            },
            discordPermissions: Object.keys(PermissionFlagsBits),
        });
    };

    getConfig = async (req: Request, res: Response) => {
        const { guild, services } = this.context(res);
        const access = res.locals.access as Access;
        const config = await configStore.get(services.botId, guild.id);
        // only the sections this person may look at are sent
        const visible = Object.entries(config).filter(([section]) => allows(access, SECTION_AREAS[section], "view"));
        return Ok(res, "Settings fetched", { config: Object.fromEntries(visible) });
    };

    saveConfig = async (req: Request, res: Response) => {
        const { guild, services } = this.context(res);
        const access = res.locals.access as Access;
        const denied = Object.keys(req.body).find((section) => !access.full && !(SECTION_AREAS[section] && allows(access, SECTION_AREAS[section], "manage")));
        if (denied) throw new Forbidden(`You cannot change the ${denied} settings`);
        const list: unknown = (req.body.commands as { list?: unknown } | undefined)?.list;
        const taken = Array.isArray(list) ? list.find((item) => isReserved(String(item?.name).trim().toLowerCase())) : null;
        if (taken) throw new BadRequest(`/${taken.name} is already one of the bot's commands. Pick another name.`);
        // a command that punishes people is a way to hand out that power, so editing it needs that right too
        const staffStep = Array.isArray(list) && list.some((item) => Array.isArray(item?.steps) && item.steps.some((step: { type?: string }) => (STAFF_STEPS as readonly string[]).includes(String(step?.type))));
        if (staffStep && !access.full && !allows(access, "members", "manage")) {
            throw new Forbidden("Commands with moderation actions can only be saved by someone who manages members");
        }
        // only the platform owner switches music and recording on or off, and only for their own bot
        const audio = req.body.audio as { music?: unknown; recording?: unknown } | undefined;
        if (audio) {
            const before = (await configStore.get(services.botId, guild.id)).audio;
            const switched = Boolean(audio.music) !== before.music || Boolean(audio.recording) !== before.recording;
            if (switched && !await mayToggleAudio(req, services.botId)) throw new Forbidden("Only the platform owner can turn music or recording on or off");
        }
        let config = await configStore.update(services.botId, guild.id, req.body).catch((error) => {
            const issue = error?.issues?.[0];
            if (issue) throw new BadRequest(`${issue.path.join(".")}: ${issue.message}`);
            throw error;
        });
        // permissions of commands that no longer exist are dropped, so a new command cannot inherit them
        if (req.body.commands) {
            const names = new Set(config.commands.list.map((item) => `cmd.${item.name}`));
            const permissions = config.permissions.map((grant) => ({ ...grant, allow: grant.allow.filter((key) => !key.startsWith("cmd.") || names.has(key)) }));
            if (permissions.some((grant, at) => grant.allow.length !== config.permissions[at].allow.length)) {
                config = await configStore.update(services.botId, guild.id, { permissions });
            }
        }
        if (req.body.permissions) await services.voice.syncBypass(guild);
        if (req.body.security) await services.gate.sync(guild);
        if (req.body.permissions || req.body.general || req.body.tickets || req.body.staff) await syncViewers(services.botId, guild);
        if (req.body.commands) {
            await registerCommands(services.botId, guild).catch((error) => {
                throw new BadRequest(`Saved, but Discord refused the commands: ${error.message}`);
            });
        }
        await logEvent(services.botId, guild, "dashboard", `Settings changed: ${Object.keys(req.body).join(", ")}.`);
        const visible = Object.entries(config).filter(([section]) => allows(access, SECTION_AREAS[section], "view"));
        return Ok(res, "Settings saved", { config: Object.fromEntries(visible) });
    };

    activity = async (req: Request, res: Response) => {
        const { guild, services } = this.context(res);
        const category = typeof req.query.category === "string" ? req.query.category : "";
        const logs = await (await readLogs(services.botId)).find({ botId: services.botId, guildId: guild.id, ...(category && { category }) })
            .sort({ createdAt: -1 }).limit(200).lean();
        return Ok(res, "Activity fetched", { logs });
    };

    // how much room this server's log takes in the database
    activityStorage = async (_req: Request, res: Response) => {
        const { guild, services } = this.context(res);
        const [sum] = await (await readLogs(services.botId)).aggregate<{ count: number; bytes: number }>([
            { $match: { botId: services.botId, guildId: guild.id } },
            { $group: { _id: null, count: { $sum: 1 }, bytes: { $sum: { $bsonSize: "$$ROOT" } } } },
        ]);
        return Ok(res, "Storage fetched", { count: sum?.count ?? 0, bytes: sum?.bytes ?? 0 });
    };

    // the whole log, oldest first, so what is exported can be cleared without losing anything newer
    activityExport = async (_req: Request, res: Response) => {
        const { guild, services } = this.context(res);
        const found = await (await readLogs(services.botId)).find({ botId: services.botId, guildId: guild.id })
            .sort({ createdAt: 1 }).limit(EXPORT_LIMIT + 1).select("category message createdAt -_id").lean();
        return Ok(res, "Log exported", { server: guild.name, logs: found.slice(0, EXPORT_LIMIT), more: found.length > EXPORT_LIMIT });
    };

    activityClear = async (req: Request, res: Response) => {
        const { guild, services } = this.context(res);
        const before = new Date(String(req.query.before ?? ""));
        if (Number.isNaN(before.getTime())) throw new BadRequest("Export the log first, then clear it");
        const { deletedCount } = await (await readLogs(services.botId)).deleteMany({ botId: services.botId, guildId: guild.id, createdAt: { $lte: before } });
        await logEvent(services.botId, guild, "dashboard", `${deletedCount} log entries were exported and cleared from the dashboard.`);
        return Ok(res, `Cleared ${deletedCount} entries`);
    };

    cases = async (req: Request, res: Response) => {
        const { guild, services } = this.context(res);
        const cases = await Case.find({ botId: services.botId, guildId: guild.id }).sort({ number: -1 }).limit(200).lean();
        return Ok(res, "Cases fetched", { cases });
    };

    removeWarning = async (req: Request, res: Response) => {
        const { guild, services } = this.context(res);
        const number = Number(req.params.number);
        if (!Number.isInteger(number)) throw new NotFound("Warning not found");
        await services.moderation.clearWarnings(guild, { number }, "Dashboard");
        return Ok(res, "Warning removed");
    };

    leaderboard = async (req: Request, res: Response) => {
        const { guild, services } = this.context(res);
        const by = BOARD_KEYS.find((key) => key === req.query.by) ?? "xp";
        const members = await services.xp.leaderboard(guild.id, 100, false, by);
        return Ok(res, "Leaderboard fetched", { members: members.map((member) => ({ ...member, level: levelFor(member.xp) })) });
    };

    resetXp = async (req: Request, res: Response) => {
        const { guild, services } = this.context(res);
        await Member.deleteMany({ botId: services.botId, guildId: guild.id });
        await logEvent(services.botId, guild, "dashboard", "The leaderboard was reset.");
        return Ok(res, "Leaderboard reset");
    };

    accounts = async (req: Request, res: Response) => {
        const order = req.query.order === "newest" ? "newest" : "oldest";
        return Ok(res, "Accounts fetched", { accounts: await listAccounts(this.context(res).guild, order, 100) });
    };

    tickets = async (req: Request, res: Response) => {
        const { guild, services } = this.context(res);
        const where = { botId: services.botId, guildId: guild.id };
        const [tickets, rating] = await Promise.all([
            Ticket.find(where).sort({ number: -1 }).limit(200).lean(),
            Ticket.aggregate<{ average: number; count: number }>([
                { $match: { ...where, rating: { $exists: true } } },
                { $group: { _id: null, average: { $avg: "$rating" }, count: { $sum: 1 } } },
            ]),
        ]);
        return Ok(res, "Tickets fetched", { tickets, rating: rating[0] ?? { average: 0, count: 0 } });
    };

    ticketStaff = async (req: Request, res: Response) => {
        const { guild, services } = this.context(res);
        return Ok(res, "Staff leaderboard fetched", { staff: await staffBoard(services.botId, guild.id) });
    };

    ticketPanel = async (req: Request, res: Response) => {
        const { guild, services } = this.context(res);
        const channel = guild.channels.cache.get(req.body.channelId);
        if (!channel?.isTextBased()) throw new BadRequest("Pick a text channel");
        await services.tickets.sendPanel(channel);
        return Ok(res, "Ticket button posted");
    };

    transcript = async (req: Request, res: Response) => {
        const { guild, services } = this.context(res);
        const ticketId = String(req.params.ticketId);
        const ticket = isValidObjectId(ticketId)
            ? await Ticket.findOne({ _id: ticketId, botId: services.botId, guildId: guild.id }).select("+transcript")
            : null;
        if (!ticket?.transcript) throw new NotFound("No saved conversation yet. It is saved when a ticket is closed.");
        return Ok(res, "Transcript fetched", { number: ticket.number, text: ticket.transcript });
    };

    ticketStatus = async (req: Request, res: Response) => {
        const { guild, services } = this.context(res);
        const ticketId = String(req.params.ticketId);
        const ticket = isValidObjectId(ticketId)
            ? await Ticket.findOne({ _id: ticketId, botId: services.botId, guildId: guild.id })
            : null;
        if (!ticket) throw new NotFound("Ticket not found");
        return Ok(res, await services.tickets.setStatus(guild, ticket.channelId, req.body.action));
    };

    staff = async (req: Request, res: Response) => {
        const { guild, services } = this.context(res);
        const staff = await Staff.find({ botId: services.botId, guildId: guild.id }).sort({ points: -1 }).limit(200).lean();
        return Ok(res, "Staff fetched", { staff });
    };

    teams = async (req: Request, res: Response) => {
        const { guild, services } = this.context(res);
        const teams = await Team.find({ botId: services.botId, guildId: guild.id }).sort({ name: 1 }).limit(200).lean();
        return Ok(res, "Teams fetched", { teams });
    };

    deleteTeam = async (req: Request, res: Response) => {
        const { guild, services } = this.context(res);
        const teamId = String(req.params.teamId);
        const team = isValidObjectId(teamId)
            ? await Team.findOneAndDelete({ _id: teamId, botId: services.botId, guildId: guild.id })
            : null;
        if (!team) throw new NotFound("Team not found");
        await guild.channels.cache.get(team.threadId)?.delete().catch(() => {});
        await logEvent(services.botId, guild, "dashboard", `Deleted the team ${team.name}.`);
        return Ok(res, "Team deleted");
    };

    rulesPost = async (req: Request, res: Response) => {
        const { guild, services } = this.context(res);
        await services.rules.post(guild, req.body.channelId);
        return Ok(res, "Rules posted");
    };

    welcomeTest = async (req: Request, res: Response) => {
        const { guild, services } = this.context(res);
        const channel = guild.channels.cache.get(req.body.channelId);
        if (!channel?.isTextBased()) throw new BadRequest("Pick a text channel");
        await services.welcome.test(channel);
        return Ok(res, "Test message sent");
    };

    onboardingPanel = async (req: Request, res: Response) => {
        const { guild, services } = this.context(res);
        const channel = guild.channels.cache.get(req.body.channelId);
        if (!channel?.isTextBased()) throw new BadRequest("Pick a text channel");
        await services.onboarding.sendPanel(channel);
        return Ok(res, "Get started button posted");
    };

    verifyPanel = async (req: Request, res: Response) => {
        const { guild, services } = this.context(res);
        const channel = guild.channels.cache.get(req.body.channelId);
        if (!channel?.isTextBased()) throw new BadRequest("Pick a text channel");
        await services.community.sendVerifyPanel(channel);
        return Ok(res, "Verify button posted");
    };

    // creates the "join to create" voice channel and switches temporary rooms on
    createHub = async (req: Request, res: Response) => {
        const { guild, services } = this.context(res);
        const hub = await guild.channels.create({
            name: req.body.name,
            type: ChannelType.GuildVoice,
            parent: req.body.categoryId || null,
        });
        const current = await configStore.get(services.botId, guild.id);
        const config = await configStore.update(services.botId, guild.id, {
            voice: { ...current.voice, enabled: true, hubChannelId: hub.id, categoryId: req.body.categoryId },
        });
        await logEvent(services.botId, guild, "dashboard", `Created the voice room starter ${hub.name}.`);
        return Created(res, "Voice room starter created", { config });
    };
}

export default GuildController;
