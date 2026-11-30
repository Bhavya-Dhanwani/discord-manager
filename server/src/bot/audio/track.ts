// Importing modules
import { createWriteStream, WriteStream } from "node:fs";

// 48 kHz, two channels, two bytes per sample
const BYTES_PER_MS = 192;
// gaps shorter than this are normal jitter between packets
const GAP_MS = 80;

// one speaker's raw audio, padded with silence so every track lines up when mixed
class Track {
    private stream: WriteStream;
    bytes = 0;
    heard = false;

    constructor(readonly file: string, private startedAt: number) {
        this.stream = createWriteStream(file);
        // a failed write only loses this track
        this.stream.on("error", () => {});
    }

    // adds decoded audio that was received at `now`
    write(audio: Buffer, now = Date.now()) {
        const due = Math.max(0, now - this.startedAt) * BYTES_PER_MS;
        if (due - this.bytes > GAP_MS * BYTES_PER_MS) {
            // keeping to whole samples of both channels
            let silence = Math.floor((due - this.bytes) / 4) * 4;
            this.bytes += silence;
            while (silence > 0) {
                const size = Math.min(silence, 1_000 * BYTES_PER_MS);
                this.stream.write(Buffer.alloc(size));
                silence -= size;
            }
        }
        this.stream.write(audio);
        this.bytes += audio.length;
        this.heard = true;
    }

    close() {
        return new Promise<void>((resolve) => this.stream.end(() => resolve()));
    }
}

export default Track;
