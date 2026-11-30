import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import dailyClaim from "./features/daily.rules.js";
import openStream, { isPublicAddress } from "./audio/safe.stream.js";
import Track from "./audio/track.js";
import { FILTERS, Filter, mixArguments, runFfmpeg, transcode } from "./audio/ffmpeg.js";
import rankCard from "./features/rank.card.js";
import env from "../shared/config/env.config.js";
import { mayUse } from "./features/custom.rules.js";
import { problemWith } from "./features/form.checks.js";
import { modal, pagesOf } from "./features/form.cards.js";
import { isAtlasAddress, mongoHosts } from "../shared/utils/mongoAddress.util.js";
import { decorate, hasEmoji, plainName } from "./features/channel.emoji.js";
import guildConfigSchema from "../shared/schemas/guildConfig.schema.js";

const hasFfmpeg = spawnSync(env.FFMPEG_PATH, ["-version"]).status === 0;

test("daily reward grows with a streak, resets after a missed day and cannot repeat", () => {
    const day = 86_400_000;
    const now = Date.UTC(2026, 10, 28, 12);
    assert.deepEqual(dailyClaim("", 0, 100, now), { today: "2026-11-28", streak: 1, cycleDay: 1, reward: 100 });
    assert.equal(dailyClaim("2026-11-27", 6, 100, now)?.reward, 160);
    assert.equal(dailyClaim("2026-11-27", 7, 100, now)?.cycleDay, 1);
    assert.equal(dailyClaim("2026-11-26", 20, 100, now)?.streak, 1);
    assert.equal(dailyClaim("2026-11-28", 3, 100, now), null);
    assert.equal(dailyClaim("2026-11-28", 3, 100, now + day)?.streak, 4);
});

test("only public addresses can be streamed from", () => {
    for (const address of ["127.0.0.1", "10.0.0.5", "172.16.3.4", "192.168.1.1", "169.254.169.254", "0.0.0.0", "100.64.0.1", "::1", "::", "fe80::1", "fd00::1", "::ffff:127.0.0.1", "2002:7f00:1::", "nonsense"]) {
        assert.equal(isPublicAddress(address), false, address);
    }
    assert.equal(isPublicAddress("93.184.215.14"), true);
    assert.equal(isPublicAddress("2606:4700:4700::1111"), true);
});

test("links into the host or its network are refused", async () => {
    for (const link of [
        "file:///etc/passwd", "ftp://example.com/a.mp3", "http://127.0.0.1:5000/a.mp3", "http://[::1]/a.mp3",
        "http://localhost:27017/", "http://2130706433/", "http://user:pass@example.com/a.mp3", "not a link",
    ]) {
        await assert.rejects(openStream(link), undefined, link);
    }
});

test("rank card is a PNG even when the avatar cannot be loaded", async () => {
    const user = { username: "Tester", displayAvatarURL: () => "http://127.0.0.1:1/none.png" };
    const card = await rankCard(user as never, { level: 3, xp: 1000, position: 2, color: "nonsense" });
    assert.equal((card.attachment as Buffer).subarray(1, 4).toString(), "PNG");
});

test("voice tracks are padded with silence to stay aligned", async () => {
    const folder = await mkdtemp(path.join(tmpdir(), "track-"));
    const track = new Track(path.join(folder, "a.pcm"), 0);
    track.write(Buffer.alloc(3840, 1), 20);
    track.write(Buffer.alloc(3840, 1), 1000);
    await track.close();
    const data = await readFile(track.file);
    assert.equal(data.length, 1000 * 192 + 3840);
    assert.equal(data[500 * 192], 0);
    await rm(folder, { recursive: true, force: true });
});

test("every music filter produces Ogg audio from piped input", { skip: !hasFfmpeg }, async () => {
    // half a second of tone as a wav file held in memory
    const wav = spawnSync(env.FFMPEG_PATH, ["-loglevel", "error", "-f", "lavfi", "-i", "sine=duration=0.5", "-f", "wav", "pipe:1"], { maxBuffer: 1 << 24 }).stdout;
    for (const filter of Object.keys(FILTERS) as Filter[]) {
        const output = await new Promise<Buffer>((resolve) => {
            const process = transcode(80, filter);
            const chunks: Buffer[] = [];
            process.stdout!.on("data", (chunk) => chunks.push(chunk));
            process.on("close", () => resolve(Buffer.concat(chunks)));
            process.stdin!.on("error", () => {});
            process.stdin!.end(wav);
        });
        assert.equal(output.subarray(0, 4).toString(), "OggS", filter);
    }
});

test("a playlist cannot make ffmpeg read local files", { skip: !hasFfmpeg }, async () => {
    const trap = "#EXTM3U\n#EXT-X-TARGETDURATION:1\n#EXTINF:1,\nfile:///C:/Windows/win.ini\n#EXT-X-ENDLIST\n";
    const output = await new Promise<number>((resolve) => {
        const process = transcode(100, "none");
        let bytes = 0;
        process.stdout!.on("data", (chunk: Buffer) => { bytes += chunk.length; });
        process.on("close", (code) => resolve(code === 0 ? bytes : 0));
        process.stdin!.on("error", () => {});
        process.stdin!.end(trap);
    });
    assert.equal(output, 0);
});

test("recorded tracks are mixed into one file", { skip: !hasFfmpeg }, async () => {
    const folder = await mkdtemp(path.join(tmpdir(), "mix-"));
    const files = [];
    for (const name of ["a", "b"]) {
        const track = new Track(path.join(folder, `${name}.pcm`), 0);
        track.write(Buffer.alloc(192_000, 1), 0);
        await track.close();
        files.push(track.file);
    }
    const output = path.join(folder, "out.mp3");
    await runFfmpeg(mixArguments(files, output));
    assert.ok((await stat(output)).size > 1000);
    await rm(folder, { recursive: true, force: true });
});


test("a server's own command is limited to who was named, and staff steps are never open", () => {
    const command = (change: object = {}) => guildConfigSchema.parse({ commands: { list: [{ name: "hi", description: "Hi", ...change }] } }).commands.list[0];
    const config = (change: object = {}) => guildConfigSchema.parse(change);
    const member = { id: "111111111111111111", isOwner: false, isAdmin: false, roleIds: ["222222222222222222"], topRolePosition: 1 };
    const grant = (targetId: string) => config({ permissions: [{ targetId, type: "role", allow: ["cmd.hi"] }] });
    assert.ok(mayUse(command(), member, config()));
    assert.ok(mayUse(command({ steps: [{ type: "dm", text: "x" }] }), member, config()));
    assert.ok(!mayUse(command({ steps: [{ type: "xp", amount: 50 }] }), member, config()), "no free XP");
    assert.ok(!mayUse(command({ target: "member" }), member, config()));
    assert.ok(!mayUse(command({ allowedUserIds: ["333333333333333333"] }), member, config()));
    assert.ok(mayUse(command({ target: "member", allowedUserIds: [member.id] }), member, config()));
    assert.ok(mayUse(command({ target: "member" }), member, grant(member.roleIds[0])));
    assert.ok(!mayUse(command(), member, grant("444444444444444444")), "granting it to others limits it");
    assert.ok(mayUse(command({ target: "member" }), { ...member, isAdmin: true }, config()));
    assert.throws(() => command({ steps: [{ type: "ban" }] }), /member you choose/);
});

test("the category arrow is kept when names change and ignored when they are matched", () => {
    assert.equal(plainName("╰┈➤ Staff"), "Staff");
    assert.equal(plainName("╰┈➤ 💲｜Staff"), "Staff");
    assert.equal(hasEmoji("╰┈➤ Staff"), false);
    assert.equal(decorate("╰┈➤ Staff", "💲"), "╰┈➤ 💲｜Staff");
    assert.equal(decorate("╰┈➤ 💲｜Staff", ""), "╰┈➤ Staff");
});

test("only Atlas log database addresses are open to everyone", () => {
    assert.ok(isAtlasAddress("mongodb+srv://me:p%40ss@cluster0.ab1cd.mongodb.net/logs?retryWrites=true&w=majority"));
    for (const address of [
        "mongodb://localhost:27017/db", "mongodb://me:x@10.0.0.5/db", "mongodb+srv://me:x@evil.example.com/db",
        "mongodb+srv://me:x@mongodb.net.evil.com", "mongodb+srv://a@evil.com@x.mongodb.net", "mongodb+srv://x.mongodb.net/db?proxyHost=127.0.0.1",
        "mongodb+srv://x.mongodb.net/db?%70roxyHost=127.0.0.1", "mongodb+srv://evil.com#.mongodb.net", "http://x.mongodb.net",
    ]) assert.equal(isAtlasAddress(address), false, address);
    assert.deepEqual(mongoHosts("mongodb://a:1,b:2/db"), { srv: false, hosts: ["a:1", "b:2"] });
});

test("every kind of form question makes a pop-up Discord accepts", () => {
    const questions = ["short", "long", "number", "choice", "multi", "dropdown", "yesno", "picture"]
        .map((type, index) => ({ id: `q00${index}`, type, label: type, options: ["a", "b"] }));
    const [form] = guildConfigSchema.parse({ forms: { list: [{ id: "form", name: "x".repeat(45), questions }] } }).forms.list;
    assert.equal(pagesOf(form), 2);
    for (const page of [0, 1]) assert.ok(modal(form, page).toJSON().components.length);
    assert.throws(() => guildConfigSchema.parse({ forms: { list: [{ id: "form", name: "x", questions: [{ id: "q001", type: "choice", label: "x", options: ["only"] }] }] } }));
});

test("written answers are checked, and a runaway pattern is stopped instead of freezing the bot", () => {
    const question = (change: object) => guildConfigSchema.parse({ forms: { list: [{ id: "form", name: "x", questions: [{ id: "q001", type: "short", label: "x", ...change }] }] } }).forms.list[0].questions[0];
    const digits = question({ pattern: "[0-9]+", patternError: "digits only" });
    assert.equal(problemWith(digits, "123"), null);
    assert.equal(problemWith(digits, "12a"), "digits only");
    assert.equal(problemWith(question({ pattern: "[0-9]", patternMode: "part" }), "ab1"), null);
    assert.ok(problemWith(question({ pattern: "https?://", patternMode: "without" }), "see HTTP://x.com"));
    assert.equal(problemWith(question({ pattern: "abc" }), "ABC"), null);
    assert.ok(problemWith(question({ pattern: "abc", ignoreCase: false }), "ABC"));
    assert.ok(problemWith(question({ minLength: 3 }), "ab"));
    assert.equal(problemWith(question({ required: false, pattern: "x" }), ""), null);
    assert.throws(() => question({ pattern: "(" }), /valid regular expression/);
    assert.throws(() => question({ minLength: 300 }), /shortest length/);
    for (const pattern of ["(a+)+", "(a|a)*", "(.*a){25}"]) {
        const started = Date.now();
        assert.match(problemWith(question({ pattern }), `${"a".repeat(60)}!`) ?? "", /could not be checked|expected format/);
        assert.ok(Date.now() - started < 1500, `${pattern} took ${Date.now() - started} ms`);
    }
});
