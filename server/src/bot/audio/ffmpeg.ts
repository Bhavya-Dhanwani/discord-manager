// Importing modules
import { spawn } from "node:child_process";
import env from "../../shared/config/env.config.js";

export const FILTERS = {
    none: "",
    bassboost: "bass=g=10",
    nightcore: "asetrate=48000*1.25,aresample=48000",
    slowed: "asetrate=48000*0.85,aresample=48000",
} as const;
export type Filter = keyof typeof FILTERS;

// turns whatever arrives on stdin into the Ogg Opus Discord plays
function transcode(volume: number, filter: Filter) {
    const chain = ["aresample=48000", FILTERS[filter], `volume=${volume / 100}`].filter(Boolean).join(",");
    return spawn(env.FFMPEG_PATH, [
        "-hide_banner", "-loglevel", "error",
        // the input may only be read from the pipe, so a crafted file cannot make ffmpeg open others
        "-protocol_whitelist", "pipe", "-i", "pipe:0",
        "-vn", "-af", chain, "-c:a", "libopus", "-b:a", "96k", "-f", "ogg", "pipe:1",
    ], { stdio: ["pipe", "pipe", "ignore"] });
}

// mixes raw voice tracks that start at the same moment into one mp3
function mixArguments(inputs: string[], output: string) {
    return [
        "-hide_banner", "-loglevel", "error", "-y",
        ...inputs.flatMap((file) => ["-f", "s16le", "-ar", "48000", "-ac", "2", "-i", file]),
        "-filter_complex", `amix=inputs=${inputs.length}:duration=longest:normalize=0`,
        "-b:a", "64k", output,
    ];
}

function runFfmpeg(args: string[]) {
    return new Promise<void>((resolve, reject) => {
        const process = spawn(env.FFMPEG_PATH, args, { stdio: "ignore" });
        process.on("error", reject);
        process.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited with ${code}`))));
    });
}

export { transcode, mixArguments, runFfmpeg };
