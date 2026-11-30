// Importing modules
import {
    AudioPlayer, AudioPlayerStatus, createAudioPlayer, createAudioResource, entersState, joinVoiceChannel,
    NoSubscriberBehavior, StreamType, VoiceConnection, VoiceConnectionStatus,
} from "@discordjs/voice";
import { ActionRowBuilder, ButtonBuilder, ButtonInteraction, ButtonStyle, Client, Guild, GuildMember } from "discord.js";
import configStore from "../core/config.store.js";
import logger from "../../shared/config/logger.config.js";
import BotError from "../core/errors.js";
import requirePermission from "../core/require.js";
import openStream from "./safe.stream.js";
import { Filter, transcode } from "./ffmpeg.js";
import { botMayUseAudio } from "../../shared/utils/platformOwner.util.js";

const AUDIO_LOCKED = "Music and recording are only available on the platform owner's bots.";
const MAX_QUEUE = 50;

interface Track {
    title: string;
    url: string;
}

interface Session {
    channelId: string;
    connection: VoiceConnection;
    player: AudioPlayer;
    queue: Track[];
    history: Track[];
    current?: Track;
    volume: number;
    filter: Filter;
    stopProcess?: () => void;
}

export type MusicAction = "pause" | "resume" | "skip" | "previous" | "stop" | "clear";

const titleOf = (url: string) => decodeURIComponent(new URL(url).pathname.split("/").pop() || new URL(url).hostname).slice(0, 80);

/**
 * Plays direct audio links, radio streams and the server's soundboard.
 * Needs ffmpeg on the host.
 */
class MusicService {
    private sessions = new Map<string, Session>();

    // set by the service factory: true while something else is using the voice connection
    blocked: (guildId: string) => boolean = () => false;

    constructor(private botId: string) {}

    isActive(guildId: string) {
        return this.sessions.has(guildId);
    }

    private async join(member: GuildMember) {
        const { guild } = member;
        const channel = member.voice.channel;
        if (!channel) throw new BotError("Join a voice channel first.");
        if (this.blocked(guild.id)) throw new BotError("A recording is running.");
        const existing = this.sessions.get(guild.id);
        if (existing) {
            if (existing.channelId !== channel.id) throw new BotError("I am already playing in another channel.");
            return existing;
        }

        const connection = joinVoiceChannel({
            channelId: channel.id, guildId: guild.id, adapterCreator: guild.voiceAdapterCreator, selfDeaf: true,
            // keeps several bots of this app in one server apart
            group: this.botId,
        });
        const player = createAudioPlayer({ behaviors: { noSubscriber: NoSubscriberBehavior.Play } });
        const session: Session = { channelId: channel.id, connection, player, queue: [], history: [], volume: 80, filter: "none" };
        this.sessions.set(guild.id, session);
        connection.subscribe(player);
        player.on(AudioPlayerStatus.Idle, () => void this.advance(guild.id));
        player.on("error", (error) => logger.warn({ err: error }, "Audio playback failed"));
        connection.on(VoiceConnectionStatus.Disconnected, () => this.stop(guild.id));

        try {
            await entersState(connection, VoiceConnectionStatus.Ready, 15_000);
        } catch {
            this.stop(guild.id);
            throw new BotError("I could not connect to the voice channel.");
        }
        return session;
    }

    // starts the next queued track, skipping ones that cannot be opened, and leaves when none are left
    private async advance(guildId: string): Promise<void> {
        const session = this.sessions.get(guildId);
        if (!session) return;
        session.stopProcess?.();
        if (session.current) session.history = [...session.history.slice(-19), session.current];
        session.current = session.queue.shift();
        if (!session.current) return this.stop(guildId);

        const track = session.current;
        try {
            const source = await openStream(track.url);
            // the session may have ended or moved on while the link was opening
            if (this.sessions.get(guildId) !== session || session.current !== track) return void source.destroy();
            const process = transcode(session.volume, session.filter);
            process.on("error", (error) => logger.error(error, "Could not run ffmpeg"));
            // ffmpeg closing early is normal when a track is skipped
            process.stdin!.on("error", () => {});
            source.on("error", () => process.kill());
            source.pipe(process.stdin!);
            session.stopProcess = () => { source.destroy(); process.kill(); };
            session.player.play(createAudioResource(process.stdout!, { inputType: StreamType.OggOpus }));
        } catch (error) {
            logger.warn({ err: error }, "Skipping a track that could not be opened");
            return this.advance(guildId);
        }
    }

    private async enabled(guildId: string) {
        const { audio } = await configStore.get(this.botId, guildId);
        if (!audio.music) throw new BotError("Music is turned off here. Turn it on in the dashboard.");
        return audio;
    }

    async play(member: GuildMember, url: string, title?: string, now = false) {
        // a saved sound has its own permission, checked before it gets here
        if (!now) {
            await requirePermission(this.botId, member, "music.play");
            await this.enabled(member.guild.id);
        }
        if (!await botMayUseAudio(this.botId)) throw new BotError(AUDIO_LOCKED);
        // checking the link before joining, so a bad one gives a clear answer
        (await openStream(url)).destroy();
        const session = await this.join(member);
        if (session.queue.length >= MAX_QUEUE) throw new BotError("The queue is full.");

        const track = { url, title: title ?? titleOf(url) };
        if (now) session.queue.unshift(track);
        else session.queue.push(track);

        if (!session.current) await this.advance(member.guild.id);
        else if (now) session.player.stop(true);
        else return `Queued **${track.title}** (position ${session.queue.length}).`;
        return `Playing **${track.title}**.`;
    }

    // plays one of the sounds set up in the dashboard, ahead of the queue
    async sound(member: GuildMember, name: string) {
        await requirePermission(this.botId, member, "music.sounds");
        // sounds have their own permission and work while music stays off
        const { audio } = await configStore.get(this.botId, member.guild.id);
        const found = audio.sounds.find((item) => item.name === name.trim().toLowerCase());
        if (!found) throw new BotError(audio.sounds.map((item) => item.name).join(", ") || "No sounds are set up yet.");
        return this.play(member, found.value, found.name, true);
    }

    async board(guildId: string) {
        const { audio: { sounds } } = await configStore.get(this.botId, guildId);
        if (!sounds.length) throw new BotError("No sounds are set up yet. Add them in the dashboard.");
        // Discord allows five rows of five buttons
        const rows = [];
        for (let start = 0; start < sounds.length; start += 5) {
            rows.push(new ActionRowBuilder<ButtonBuilder>().addComponents(sounds.slice(start, start + 5).map((item) =>
                new ButtonBuilder().setCustomId(`sound:${item.name}`).setLabel(item.name).setStyle(ButtonStyle.Secondary))));
        }
        return { content: "**Soundboard** · join a voice channel and press a button.", components: rows };
    }

    // the caller's session, only for people listening to it
    private listening(member: GuildMember) {
        const session = this.sessions.get(member.guild.id);
        if (!session) throw new BotError("Nothing is playing.");
        if (member.voice.channelId !== session.channelId) throw new BotError("Join my voice channel first.");
        return session;
    }

    control(member: GuildMember, action: MusicAction) {
        const session = this.listening(member);
        switch (action) {
            case "pause": session.player.pause(); return "Paused.";
            case "resume": session.player.unpause(); return "Resumed.";
            case "skip": session.player.stop(true); return "Skipped.";
            case "previous": {
                const last = session.history.pop();
                if (!last) throw new BotError("There is no earlier track.");
                session.queue.unshift(last, ...(session.current ? [session.current] : []));
                session.current = undefined;
                session.player.stop(true);
                return `Going back to **${last.title}**.`;
            }
            case "clear": session.queue = []; return "Queue cleared.";
            case "stop": this.stop(member.guild.id); return "Stopped.";
        }
    }

    setSound(member: GuildMember, change: { volume?: number; filter?: Filter }) {
        Object.assign(this.listening(member), change);
        return "Saved. It applies from the next track.";
    }

    queue(guildId: string) {
        const session = this.sessions.get(guildId);
        if (!session?.current) return "Nothing is playing.";
        const upcoming = session.queue.slice(0, 15).map((track, index) => `${index + 1}. ${track.title}`);
        return [`Now: **${session.current.title}** · volume ${session.volume}% · filter ${session.filter}`, ...upcoming].join("\n");
    }

    stop(guildId: string) {
        const session = this.sessions.get(guildId);
        if (!session) return;
        this.sessions.delete(guildId);
        session.stopProcess?.();
        session.player.stop(true);
        if (session.connection.state.status !== VoiceConnectionStatus.Destroyed) session.connection.destroy();
    }

    // leaving once nobody is listening
    onVoiceState(guild: Guild) {
        const session = this.sessions.get(guild.id);
        const channel = session && guild.channels.cache.get(session.channelId);
        if (!session) return;
        if (!channel?.isVoiceBased() || !channel.members.some((member) => !member.user.bot)) this.stop(guild.id);
    }

    stopAll() {
        for (const guildId of [...this.sessions.keys()]) this.stop(guildId);
    }

    async onButton(interaction: ButtonInteraction, _client: Client<true>) {
        if (!interaction.inCachedGuild()) throw new BotError("Use this inside the server.");
        return this.sound(interaction.member, interaction.customId.split(":")[1]);
    }
}

export { AUDIO_LOCKED };
export default MusicService;
