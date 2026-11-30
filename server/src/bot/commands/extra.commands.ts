// Importing modules
import BotError from "../core/errors.js";
import { Filter, FILTERS } from "../audio/ffmpeg.js";
import type { MusicAction } from "../audio/music.service.js";
import { Command, Subcommand, options } from "./command.js";

const control = (name: MusicAction, description: string): Subcommand => ({
    name,
    description,
    run: async ({ interaction, services }) => services.music.control(interaction.member, name),
});

const music: Subcommand[] = [
    {
        name: "play",
        description: "Play a direct audio link or radio stream",
        options: [options.text("url", "Direct link to audio", true, { max_length: 500 })],
        run: ({ interaction, services }) => services.music.play(interaction.member, interaction.options.getString("url", true)),
    },
    control("pause", "Pause"),
    control("resume", "Resume"),
    control("skip", "Skip to the next track"),
    control("previous", "Go back one track"),
    control("clear", "Empty the queue"),
    control("stop", "Stop and leave"),
    { name: "queue", description: "What is playing and what is next", run: async ({ interaction, services }) => services.music.queue(interaction.guildId) },
    {
        name: "volume",
        description: "Set the volume",
        options: [options.number("percent", "0 to 200", true, { min_value: 0, max_value: 200 })],
        run: async ({ interaction, services }) => services.music.setSound(interaction.member, { volume: interaction.options.getInteger("percent", true) }),
    },
    {
        name: "filter",
        description: "Apply a sound effect",
        options: [options.text("name", "Effect", true, { choices: Object.keys(FILTERS).map((value) => ({ name: value, value })) })],
        run: async ({ interaction, services }) => services.music.setSound(interaction.member, { filter: interaction.options.getString("name", true) as Filter }),
    },
];

const extraCommands: Command[] = [
    { name: "music", description: "Play audio links and radio", subcommands: music },
    {
        name: "sound",
        description: "The server soundboard",
        subcommands: [
            {
                name: "play",
                description: "Play a saved sound",
                options: [options.text("name", "Sound name", true, { max_length: 30 })],
                run: ({ interaction, services }) => services.music.sound(interaction.member, interaction.options.getString("name", true)),
            },
            { name: "board", description: "Post soundboard buttons", isPublic: true, run: ({ interaction, services }) => services.music.board(interaction.guildId) },
        ],
    },
    {
        name: "record",
        description: "Record a voice channel with consent",
        subcommands: [
            { name: "start", description: "Start recording your channel", permission: "audio.record", run: ({ interaction, services }) => services.recording.start(interaction.member) },
            { name: "stop", description: "Stop and save the recording", run: ({ interaction, services }) => services.recording.stop(interaction.member) },
            { name: "status", description: "See who is being recorded", run: async ({ interaction, services }) => services.recording.status(interaction.guildId) },
        ],
    },
    {
        name: "tag",
        description: "Show one of the server's saved replies",
        isPublic: true,
        options: [options.text("name", "Reply name", true, { max_length: 30 })],
        run: ({ interaction, services }) => services.community.custom(interaction.guildId, interaction.options.getString("name", true)),
    },
    {
        name: "verifypanel",
        description: "Post the verification button here",
        permission: "community.manage",
        run: async ({ interaction, services }) => {
            if (!interaction.channel) throw new BotError("Use this in a channel.");
            await services.community.sendVerifyPanel(interaction.channel);
            return "Verification button posted.";
        },
    },
];

export default extraCommands;
