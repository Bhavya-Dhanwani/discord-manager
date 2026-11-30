// Importing modules
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { AudioReceiveStream, EndBehaviorType, entersState, joinVoiceChannel, VoiceConnection, VoiceConnectionStatus } from "@discordjs/voice";
import {
    ActionRowBuilder, AttachmentBuilder, ButtonBuilder, ButtonInteraction, ButtonStyle, Client, Guild, GuildMember, VoiceBasedChannel,
} from "discord.js";
import OpusScript from "opusscript";
import configStore from "../core/config.store.js";
import logEvent from "../core/log.service.js";
import logger from "../../shared/config/logger.config.js";
import BotError from "../core/errors.js";
import toAccessMember from "../core/member.js";
import { hasPermission } from "../core/access.js";
import Track from "./track.js";
import { mixArguments, runFfmpeg } from "./ffmpeg.js";
import type MusicService from "./music.service.js";
import { botMayUseAudio } from "../../shared/utils/platformOwner.util.js";
import { AUDIO_LOCKED } from "./music.service.js";

const MAX_MINUTES = 10;
const MAX_PEOPLE = 10;

interface Speaker {
    track: Track;
    stream: AudioReceiveStream;
    decoder: OpusScript;
}

interface Recording {
    channel: VoiceBasedChannel;
    connection: VoiceConnection;
    folder: string;
    startedAt: number;
    starterId: string;
    speakers: Map<string, Speaker>;
    timer: NodeJS.Timeout;
}

/**
 * Records a voice channel with consent: only people who press "Record me" are captured, and
 * leaving the recording deletes their audio. The result is posted in the channel's own chat.
 */
class RecordingService {
    private recordings = new Map<string, Recording>();
    private starting = new Set<string>();

    constructor(private botId: string, private music: MusicService) {}

    isActive(guildId: string) {
        return this.recordings.has(guildId) || this.starting.has(guildId);
    }

    private async allowed(member: GuildMember) {
        return hasPermission(toAccessMember(member), await configStore.get(this.botId, member.guild.id), "audio.record");
    }

    async start(member: GuildMember) {
        const { guild } = member;
        const { audio } = await configStore.get(this.botId, guild.id);
        if (!audio.recording) throw new BotError("Recording is turned off here. Turn it on in the dashboard.");
        if (!await botMayUseAudio(this.botId)) throw new BotError(AUDIO_LOCKED);
        const channel = member.voice.channel;
        if (!channel) throw new BotError("Join a voice channel first.");
        if (this.isActive(guild.id)) throw new BotError("A recording is already running.");
        if (this.music.isActive(guild.id)) throw new BotError("Stop the music first.");

        this.starting.add(guild.id);
        let connection: VoiceConnection | undefined;
        try {
            connection = joinVoiceChannel({
                channelId: channel.id, guildId: guild.id, adapterCreator: guild.voiceAdapterCreator,
                selfDeaf: false, selfMute: true, group: this.botId,
            });
            await entersState(connection, VoiceConnectionStatus.Ready, 15_000);
            // announcing first: if people cannot be told, nothing is recorded
            await channel.send({
                content: `🔴 **Recording** started by <@${member.id}>. Only people who press **Record me** are captured. It stops after ${MAX_MINUTES} minutes.`,
                components: [new ActionRowBuilder<ButtonBuilder>().addComponents(
                    new ButtonBuilder().setCustomId("record:join").setLabel("Record me").setStyle(ButtonStyle.Success),
                    new ButtonBuilder().setCustomId("record:leave").setLabel("Remove me").setStyle(ButtonStyle.Secondary),
                    new ButtonBuilder().setCustomId("record:stop").setLabel("Stop").setStyle(ButtonStyle.Danger),
                )],
            });
            const timer = setTimeout(() => void this.finish(guild), MAX_MINUTES * 60_000);
            this.recordings.set(guild.id, {
                channel, connection, timer, starterId: member.id, startedAt: Date.now(), speakers: new Map(),
                folder: await mkdtemp(path.join(tmpdir(), "recording-")),
            });
            connection.on(VoiceConnectionStatus.Disconnected, () => void this.finish(guild));
        } catch (error) {
            connection?.destroy();
            logger.warn({ err: error }, "Could not start a recording");
            throw new BotError("I could not start recording. Check that I can join and send messages in that channel.");
        } finally {
            this.starting.delete(guild.id);
        }
        await logEvent(this.botId, guild, "voice", `${member.user.tag} started recording ${channel.name}.`);
        return "Recording started. Press **Record me** in the channel chat to be included.";
    }

    private current(member: GuildMember) {
        const recording = this.recordings.get(member.guild.id);
        if (!recording) throw new BotError("Nothing is being recorded.");
        return recording;
    }

    private consent(member: GuildMember) {
        const recording = this.current(member);
        if (member.voice.channelId !== recording.channel.id) throw new BotError("Join the recorded channel first.");
        if (recording.speakers.has(member.id)) return "You are already being recorded.";
        if (recording.speakers.size >= MAX_PEOPLE) throw new BotError(`Only ${MAX_PEOPLE} people can be recorded.`);

        const speaker: Speaker = {
            track: new Track(path.join(recording.folder, `${member.id}.pcm`), recording.startedAt),
            stream: recording.connection.receiver.subscribe(member.id, { end: { behavior: EndBehaviorType.Manual } }),
            decoder: new OpusScript(48000, 2),
        };
        speaker.stream.on("data", (packet: Buffer) => {
            // a damaged packet is dropped rather than ending the recording
            try { speaker.track.write(speaker.decoder.decode(packet)); } catch { /* skip */ }
        });
        speaker.stream.on("error", () => {});
        recording.speakers.set(member.id, speaker);
        return "You are being recorded. Press **Remove me** to stop and delete your audio.";
    }

    private async release(speaker: Speaker) {
        speaker.stream.destroy();
        await speaker.track.close();
        speaker.decoder.delete();
    }

    private async withdraw(member: GuildMember) {
        const recording = this.current(member);
        const speaker = recording.speakers.get(member.id);
        if (!speaker) return "You are not being recorded.";
        recording.speakers.delete(member.id);
        await this.release(speaker);
        await rm(speaker.track.file, { force: true });
        return "Removed. Your audio was deleted.";
    }

    async stop(member: GuildMember) {
        const recording = this.current(member);
        if (member.id !== recording.starterId && !(await this.allowed(member))) throw new BotError("Only the person who started it or staff can stop it.");
        await this.finish(member.guild);
        return "Recording stopped.";
    }

    status(guildId: string) {
        const recording = this.recordings.get(guildId);
        if (!recording) return "Nothing is being recorded.";
        const minutes = Math.floor((Date.now() - recording.startedAt) / 60_000);
        return `Recording <#${recording.channel.id}> for ${minutes} minute(s). Included: ${[...recording.speakers.keys()].map((id) => `<@${id}>`).join(" ") || "nobody yet"}.`;
    }

    // mixes the tracks, posts the file and deletes everything from disk
    private async finish(guild: Guild) {
        const recording = this.recordings.get(guild.id);
        if (!recording) return;
        this.recordings.delete(guild.id);
        clearTimeout(recording.timer);
        try {
            const speakers = [...recording.speakers.values()];
            await Promise.all(speakers.map((speaker) => this.release(speaker)));
            if (recording.connection.state.status !== VoiceConnectionStatus.Destroyed) recording.connection.destroy();

            const files = speakers.filter((speaker) => speaker.track.heard).map((speaker) => speaker.track.file);
            if (!files.length) {
                await recording.channel.send("Recording ended. No audio was captured.");
                return;
            }
            const output = path.join(recording.folder, "recording.mp3");
            await runFfmpeg(mixArguments(files, output));
            const result = { content: "Recording ended.", files: [new AttachmentBuilder(output)] };
            // a temporary room can be deleted before the file is ready, so the starter gets it instead
            await recording.channel.send(result).catch(async () => {
                const starter = await guild.members.fetch(recording.starterId);
                await starter.send(result);
            });
            await logEvent(this.botId, guild, "voice", `A recording of ${recording.channel.name} was saved to its chat.`);
        } catch (error) {
            logger.warn({ err: error }, "Could not finish a recording");
            await recording.channel.send("Recording ended, but I could not save it.").catch(() => {});
        } finally {
            await rm(recording.folder, { recursive: true, force: true });
        }
    }

    // ending once nobody is left in the channel
    onVoiceState(guild: Guild) {
        const recording = this.recordings.get(guild.id);
        if (recording && !recording.channel.members.some((member) => !member.user.bot)) void this.finish(guild);
    }

    async stopAll() {
        await Promise.all([...this.recordings.values()].map((recording) => this.finish(recording.channel.guild)));
    }

    async onButton(interaction: ButtonInteraction, _client: Client<true>) {
        if (!interaction.inCachedGuild()) throw new BotError("Use this inside the server.");
        const action = interaction.customId.split(":")[1];
        if (action === "join") return this.consent(interaction.member);
        if (action === "leave") return this.withdraw(interaction.member);
        return this.stop(interaction.member);
    }
}

export default RecordingService;
