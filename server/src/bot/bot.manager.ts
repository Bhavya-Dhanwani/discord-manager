// Importing modules
import { Client, Events, GatewayIntentBits, Guild, Interaction, MessageFlags } from "discord.js";
import Bot from "../shared/models/bot.model.js";
import logger from "../shared/config/logger.config.js";
import { decrypt } from "../shared/utils/crypto.util.js";
import createServices, { BotServices } from "./core/services.js";
import onAudit from "./features/audit.log.js";
import syncViewers from "./features/viewers.js";
import BotError from "./core/errors.js";
import card from "./core/reply.js";
import runCommand, { onHelp, runTextHelp, registerCommands, runAutocomplete } from "./commands/index.js";
import { onPanel } from "./features/voice.panel.js";
import { buttonEmojis } from "./features/voice.art.js";
import configStore from "./core/config.store.js";
import syncDepartmentRoles from "./features/department.roles.js";

export interface RunningBot {
    status: "starting" | "online" | "error";
    error?: string;
    client?: Client;
    services: BotServices;
}

// runs an event handler without letting a failure crash the process
function safely(task: () => Promise<unknown>) {
    task().catch((error) => logger.warn({ err: error }, "Bot event failed"));
}

// turns a login failure into advice the dashboard user can act on
function explain(error: Error) {
    if (/disallowed intents/i.test(error.message)) {
        return "Turn on 'Server Members Intent' and 'Message Content Intent' in the Discord Developer Portal, then start again.";
    }
    if (/token/i.test(error.message)) return "Discord rejected the token. Add the bot again with a fresh token.";
    return error.message;
}

/**
 * Owns the live Discord connection of every connected bot.
 * ponytail: all bots share this process; shard across workers once there are hundreds of them.
 */
class BotManager {
    private bots = new Map<string, RunningBot>();
    private queues = new Map<string, Promise<unknown>>();

    // runs start and stop of one bot in order, so quick repeated clicks cannot leave a stray connection
    private inOrder(botId: string, task: () => Promise<void>) {
        const next = (this.queues.get(botId) ?? Promise.resolve()).catch(() => {}).then(task);
        this.queues.set(botId, next);
        return next;
    }

    get(botId: string) {
        return this.bots.get(botId);
    }

    // connects every bot that was left switched on
    async startAll() {
        for (const bot of await Bot.find({ enabled: true }).select("_id")) await this.start(bot.id);
    }

    start(botId: string) {
        return this.inOrder(botId, () => this.connect(botId));
    }

    stop(botId: string) {
        return this.inOrder(botId, () => this.disconnect(botId));
    }

    private async connect(botId: string) {
        await this.disconnect(botId);
        const bot = await Bot.findById(botId).select("+token");
        if (!bot) return;

        const services = createServices(botId);
        const client = new Client({
            intents: [
                GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers, GatewayIntentBits.GuildModeration,
                GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent, GatewayIntentBits.GuildVoiceStates,
            ],
            // nothing the bot says can ping anyone unless a call explicitly allows it
            allowedMentions: { parse: [] },
        });
        const entry: RunningBot = { status: "starting", client, services };
        this.bots.set(botId, entry);
        this.listen(client, services, entry);

        try {
            await client.login(decrypt(bot.token));
        } catch (error) {
            await client.destroy();
            entry.status = "error";
            entry.error = explain(error as Error);
            entry.client = undefined;
        }
    }

    private async disconnect(botId: string) {
        const entry = this.bots.get(botId);
        this.bots.delete(botId);
        // leaving voice and saving recordings while the connection still works
        entry?.services.music.stopAll();
        await entry?.services.recording.stopAll();
        await entry?.client?.destroy();
    }

    async stopAll() {
        await Promise.all([...this.bots.keys()].map((botId) => this.stop(botId)));
    }

    // wires Discord events to the feature services
    private listen(client: Client, services: BotServices, entry: RunningBot) {
        const setUp = (guild: Guild) => safely(async () => {
            await registerCommands(services.botId, guild);
            await services.voice.cleanup(guild);
            await services.voice.syncBypass(guild);
            await syncViewers(services.botId, guild);
        });
        let voiceTimer: NodeJS.Timeout | undefined;

        client.once(Events.ClientReady, (ready) => {
            entry.status = "online";
            ready.guilds.cache.forEach(setUp);
            // uploading button icons ahead of time, so the first voice room does not wait for them
            void buttonEmojis(ready);
            voiceTimer = setInterval(() => {
                // the timer ends with its client
                if (!client.isReady()) return clearInterval(voiceTimer);
                client.guilds.cache.forEach((guild) => safely(() => services.xp.tickVoice(guild)));
            }, 60_000);
            voiceTimer.unref();
            const ticketTimer = setInterval(() => {
                if (!client.isReady()) return clearInterval(ticketTimer);
                client.guilds.cache.forEach((guild) => {
                    safely(() => services.tickets.tick(guild));
                    safely(() => services.feeds.tick(guild));
                    safely(() => services.clock.tick(guild));
                });
            }, 30_000);
            ticketTimer.unref();
        });
        client.on(Events.Error, (error) => logger.warn({ err: error }, "Discord client error"));
        client.on(Events.GuildCreate, setUp);

        client.on(Events.MessageCreate, (message) => safely(async () => {
            // removed messages earn nothing and run nothing
            if (await services.automod.check(message)) return;
            await services.tickets.onMessage(message);
            await services.xp.onMessage(message);
            await services.community.onMessage(message);
            await runTextHelp(message, services);
        }));
        client.on(Events.MessageUpdate, (before, message) => {
            safely(() => services.activity.onEdit(before, message));
            safely(() => services.automod.check(message, true));
        });
        client.on(Events.MessageDelete, (message) => safely(() => services.activity.onDelete(message)));
        client.on(Events.ChannelCreate, (channel) => {
            safely(() => services.voice.syncBypass(channel.guild));
            safely(() => services.quarantine.onChannelCreate(channel));
        });

        client.on(Events.GuildAuditLogEntryCreate, (log, guild) => {
            safely(() => services.security.onAuditEntry(log, guild));
            safely(() => onAudit(services.botId, log, guild));
        });
        // getting the verification role by any route, such as from Wick, makes the profile
        client.on(Events.GuildMemberUpdate, (before, after) => safely(async () => {
            const { community } = await configStore.get(services.botId, after.guild.id);
            const role = community.verifyRoleId;
            await services.gate.onUpdate(after);
            await syncDepartmentRoles(services.botId, after, before);
            if (role && !before.partial && !before.roles.cache.has(role) && after.roles.cache.has(role)) await services.intros.ensure(after);
        }));
        client.on(Events.ChannelCreate, (channel) => safely(() => services.gate.onChannel(channel)));
        client.on(Events.GuildMemberAdd, (member) => safely(async () => {
            safely(() => services.wick.onJoin(member));
            if (await services.security.onMemberJoin(member)) {
                await services.quarantine.rejoin(member);
                safely(() => services.gate.onJoin(member));
                safely(() => services.activity.onJoin(member));
                // each runs on its own, so one failing does not silence the others
                safely(() => services.onboarding.onJoin(member));
                safely(() => services.welcome.onJoin(member));
                safely(() => services.alts.onJoin(member));
            }
        }));
        client.on(Events.GuildMemberRemove, (member) => {
            safely(() => services.activity.onLeave(member));
            safely(() => services.welcome.onLeave(member));
        });
        client.on(Events.VoiceStateUpdate, (before, after) => {
            services.music.onVoiceState(after.guild);
            services.recording.onVoiceState(after.guild);
            safely(() => services.voice.onVoiceState(before, after));
            safely(() => services.activity.onVoice(before, after));
        });
        client.on(Events.InteractionCreate, (interaction) => safely(() => this.interaction(interaction, services)));
    }

    // answers commands, ticket buttons and room controls, showing expected errors to the user
    private async interaction(interaction: Interaction, services: BotServices) {
        if (interaction.isAutocomplete()) {
            if (interaction.inCachedGuild()) await runAutocomplete(interaction, services);
            return;
        }
        if (!interaction.isChatInputCommand() && !interaction.isMessageComponent() && !interaction.isModalSubmit()) return;
        try {
            if (interaction.isChatInputCommand()) {
                if (interaction.inCachedGuild()) await runCommand(interaction, services);
            } else if (interaction.isMessageComponent() && interaction.customId.startsWith("help:")) {
                if (interaction.inCachedGuild()) await onHelp(interaction, services);
            } else if (interaction.customId.startsWith("voice:")) {
                await onPanel(interaction, services.voice);
            } else if (interaction.isButton() && /^form:(open|next):/.test(interaction.customId)) {
                // a pop-up has to be the first answer, so nothing is deferred
                if (interaction.inCachedGuild()) await services.forms.open(interaction);
            } else if (interaction.isModalSubmit() && interaction.customId.startsWith("form:")) {
                await interaction.deferReply({ flags: MessageFlags.Ephemeral });
                if (!interaction.inCachedGuild()) return;
                await interaction.editReply(interaction.customId.startsWith("form:decide:")
                    ? card(await services.forms.onReason(interaction))
                    : await services.forms.onPage(interaction));
            } else if (interaction.isButton() && interaction.customId.startsWith("form:")) {
                // asking for a reason opens a pop-up, so the service defers only when it does not
                if (!interaction.inCachedGuild()) return;
                const reply = await services.forms.onButton(interaction);
                if (reply) await interaction.editReply(card(reply));
            } else if (interaction.isModalSubmit() && interaction.customId.startsWith("ticket:")) {
                await interaction.deferReply({ flags: MessageFlags.Ephemeral });
                await interaction.editReply(card(await services.tickets.onForm(interaction)));
            } else if (interaction.isButton() && interaction.customId.startsWith("ticket:new:")) {
                // a pop-up has to be the first answer, so nothing is deferred
                await services.tickets.showForm(interaction);
            } else if (interaction.isUserSelectMenu() && interaction.customId.startsWith("ticket:")) {
                await interaction.deferReply({ flags: MessageFlags.Ephemeral });
                await interaction.editReply(card(await services.tickets.onPick(interaction)));
            } else if (interaction.isStringSelectMenu() && interaction.customId.startsWith("onboard:")) {
                await interaction.deferReply({ flags: MessageFlags.Ephemeral });
                await interaction.editReply(card(await services.onboarding.onSelect(interaction)));
            } else if (interaction.isStringSelectMenu() && interaction.customId.startsWith("msg:")) {
                await interaction.deferReply({ flags: MessageFlags.Ephemeral });
                await interaction.editReply(card(await services.studio.onSelect(interaction)));
            } else if (interaction.customId.startsWith("chat:")) {
                // some of these open a pop-up or a menu, so the service decides how to answer
                await services.chats.onInteraction(interaction);
            } else if (interaction.isButton() && interaction.customId.startsWith("profile:")) {
                // some buttons open a pop-up, so the service decides how to answer
                await services.intros.onButton(interaction);
            } else if (interaction.isModalSubmit() && (interaction.customId === "profile:tags" || interaction.customId === "profile:banner")) {
                await interaction.deferReply({ flags: MessageFlags.Ephemeral });
                await interaction.editReply(card(await services.intros.onEdit(interaction)));
            } else if (interaction.isModalSubmit() && interaction.customId === "profile:form") {
                await interaction.deferReply({ flags: MessageFlags.Ephemeral });
                await interaction.editReply(card(await services.intros.onForm(interaction)));
            } else if (interaction.isButton()) {
                // the part of the button id before the first colon says which feature owns it
                const owner = {
                    ticket: services.tickets, staff: services.staff, team: services.teams,
                    verify: services.community, sound: services.music, record: services.recording, onboard: services.onboarding, msg: services.studio,
                }[interaction.customId.split(":")[0]];
                if (!owner) return;
                await interaction.deferReply({ flags: MessageFlags.Ephemeral });
                const reply = await owner.onButton(interaction, interaction.client);
                // the channel may be gone after deleting a ticket
                await interaction.editReply(typeof reply === "string" ? card(reply) : reply).catch(() => {});
            }
        } catch (error) {
            const expected = error instanceof BotError;
            if (!expected) logger.warn({ err: error }, "Interaction failed");
            const message = expected
                ? error.message
                : "That did not work. Check that my role is high enough and has the needed permissions.";
            const answer = card(message, "error");
            if (interaction.deferred || interaction.replied) await interaction.editReply(answer).catch(() => {});
            else await interaction.reply({ ...answer, flags: MessageFlags.Ephemeral }).catch(() => {});
        }
    }
}

export default new BotManager();
