import { test } from "node:test";
import assert from "node:assert/strict";
import { PermissionFlagsBits } from "discord.js";
import guildConfigSchema from "../shared/schemas/guildConfig.schema.js";
import findViolation from "./features/automod.rules.js";
import levelFor from "./features/xp.rules.js";
import { addsDangerousPermission } from "./features/security.rules.js";
import { AccessMember, hasPermission, outranks } from "./core/access.js";
import SlidingWindow from "./core/window.js";
import { commandDefinitions, findHandler, gateOf, helpSource } from "./commands/index.js";
import { helpCard } from "./commands/help.js";
import type { GuildMember } from "discord.js";
import { planFor } from "./features/member.access.js";
import welcomeGuide from "./features/welcome.guide.js";

const member = (over: Partial<AccessMember> = {}): AccessMember =>
    ({ id: "100000000000000001", isOwner: false, isAdmin: false, roleIds: [], topRolePosition: 1, ...over });

test("empty settings produce safe defaults", () => {
    const config = guildConfigSchema.parse({});
    assert.equal(config.security.antiNuke, true);
    assert.equal(config.security.antiBot, true);
    assert.equal(config.automod.enabled, false);
    assert.equal(config.voice.nameTemplate, "{user}'s room");
});

test("settings reject out of range values and unknown permissions", () => {
    assert.throws(() => guildConfigSchema.parse({ security: { nukeLimit: 0 } }));
    assert.throws(() => guildConfigSchema.parse({ permissions: [{ targetId: "100000000000000001", type: "role", allow: ["everything"] }] }));
});

test("automod catches words, invites, links, mentions and caps", () => {
    const rules = guildConfigSchema.parse({
        automod: { bannedWords: ["bad", "c++"], blockLinks: true, maxMentions: 2, capsPercent: 70 },
    }).automod;
    assert.equal(findViolation("that is BAD!", 0, rules), "used a banned word");
    assert.equal(findViolation("b​ad", 0, rules), "used a banned word");
    assert.equal(findViolation("i love c++ a lot", 0, rules), "used a banned word");
    assert.equal(findViolation("a badge of honour", 0, rules), null);
    assert.equal(findViolation("join discord.gg/abc", 0, rules), "posted a server invite");
    assert.equal(findViolation("see https://example.com", 0, rules), "posted a link");
    assert.equal(findViolation("hi all", 3, rules), "mentioned too many people");
    assert.equal(findViolation("STOP SHOUTING NOW", 0, rules), "used too many capital letters");
    assert.equal(findViolation("a normal message", 1, rules), null);
});

test("permissions come from roles, users, ownership or administrator", () => {
    const config = guildConfigSchema.parse({
        permissions: [{ targetId: "200000000000000002", type: "role", allow: ["voice.move"] }],
    });
    assert.equal(hasPermission(member(), config, "voice.move"), false);
    assert.equal(hasPermission(member({ roleIds: ["200000000000000002"] }), config, "voice.move"), true);
    assert.equal(hasPermission(member({ roleIds: ["200000000000000002"] }), config, "mod.ban"), false);
    assert.equal(hasPermission(member({ isAdmin: true }), config, "mod.ban"), true);
});

test("nobody can punish equals, superiors, the owner or themselves", () => {
    const actor = member({ topRolePosition: 5 });
    const other = (over: Partial<AccessMember>) => member({ id: "100000000000000002", ...over });
    assert.equal(outranks(actor, other({ topRolePosition: 4 })), true);
    assert.equal(outranks(actor, other({ topRolePosition: 5 })), false);
    assert.equal(outranks(actor, other({ isOwner: true, topRolePosition: 0 })), false);
    assert.equal(outranks(actor, actor), false);
});

test("only newly added dangerous permissions are flagged", () => {
    const { Administrator, SendMessages } = PermissionFlagsBits;
    assert.equal(addsDangerousPermission(SendMessages, SendMessages | Administrator), true);
    assert.equal(addsDangerousPermission(Administrator, Administrator | SendMessages), false);
    assert.equal(addsDangerousPermission(Administrator, 0n), false);
});

test("sliding window forgets old hits", () => {
    const window = new SlidingWindow();
    assert.equal(window.hit("a", 1000, 0), 1);
    assert.equal(window.hit("a", 1000, 500), 2);
    assert.equal(window.hit("a", 1000, 1600), 1);
});

test("levels get harder to reach", () => {
    assert.deepEqual([0, 99, 100, 399, 400].map(levelFor), [0, 0, 1, 1, 2]);
});

test("slash commands fit Discord's limits", () => {
    const valid = /^[a-z_]{1,32}$/;
    const names = commandDefinitions.map((command) => command.name);
    assert.equal(new Set(names).size, names.length);
    assert.ok(names.length <= 100);
    for (const command of commandDefinitions) {
        assert.match(command.name, valid);
        assert.ok(command.description.length <= 100, command.name);
        const options = command.options ?? [];
        assert.ok(options.length <= 25, command.name);
        for (const option of options) {
            assert.match(option.name, valid);
            assert.ok(option.description.length <= 100, option.name);
            const nested = "options" in option ? option.options ?? [] : [];
            for (const list of [options, nested]) {
                // Discord requires required options to come first
                const required = list.map((item) => Boolean("required" in item && item.required));
                assert.deepEqual(required, [...required].sort((a, b) => Number(b) - Number(a)), command.name);
            }
        }
    }
});

test("help shows each reader what they may run, in messages that fit", () => {
    const config = guildConfigSchema.parse({});
    const person = (admin: boolean) => ({
        id: "1", client: {}, guild: { ownerId: "2" }, permissions: { has: () => admin },
        roles: { cache: new Map(), highest: { position: 1 } },
    }) as unknown as GuildMember;
    // every page of every family, as one text
    const read = (admin: boolean) => {
        const viewer = { member: person(admin), config, botName: "Bot" };
        const menu = (helpCard(helpSource(), viewer).components[1] as any).toJSON().components[0].options as { value: string }[];
        return [helpCard(helpSource(), viewer), ...menu.flatMap(({ value }) => [0, 1, 2, 3].map((page) => helpCard(helpSource(), viewer, value, page)))]
            .map((message) => {
                const texts: string[] = [];
                JSON.stringify(message.components, (key, item) => { if (key === "content") texts.push(item); return item; });
                assert.ok(texts.join("").length <= 4000, `a help message is ${texts.join("").length} characters`);
                return texts.join("\n");
            }).join("\n");
    };
    const everything = read(true);
    for (const command of commandDefinitions as unknown as { name: string; options?: { type: number; name: string }[] }[]) {
        const subs = (command.options ?? []).flatMap((item: any) => item.type === 1 ? [item.name]
            : item.type === 2 ? item.options.map((inner: any) => `${item.name} ${inner.name}`) : []);
        for (const name of subs.length ? subs.map((item) => `${command.name} ${item}`) : [command.name]) {
            assert.ok(everything.includes(`/${name}`), name);
        }
    }
    const member = read(false);
    assert.ok(member.includes("/daily") && member.includes("`!rank`"));
    assert.ok(!member.includes("/ban") && !member.includes("/permission"), "staff commands stay hidden from members");
});

test("every command sits behind a permission, apart from help, privacy and ticket handling", () => {
    const open: string[] = [];
    for (const command of commandDefinitions as unknown as { name: string; options?: { type: number; name: string }[] }[]) {
        const subs = (command.options ?? []).flatMap((item: any) => item.type === 1 ? [item]
            : item.type === 2 ? item.options.map((inner: any) => ({ type: 1, name: `${item.name} ${inner.name}` })) : []);
        for (const sub of subs.length ? subs : [undefined]) {
            const handler = findHandler(command.name, sub?.name);
            if (!handler?.permission && !gateOf(command.name, sub?.name)) open.push(command.name);
        }
    }
    // tickets other than opening one are checked against the ticket's own staff
    assert.deepEqual([...new Set(open)].sort(), ["help", "privacy", "ticket"]);
});

test("everyday permissions are open until switched off", () => {
    const member = { id: "1", roleIds: [], isOwner: false, isAdmin: false };
    const config = guildConfigSchema.parse({});
    assert.ok(hasPermission(member, config, "tickets.open"));
    assert.ok(!hasPermission(member, config, "music.play") && !hasPermission(member, config, "music.sounds"));
    const old = guildConfigSchema.parse({ permissions: [{ targetId: "123456789012345678", type: "role", allow: ["voice.rooms", "mod.ban"] }] });
    assert.deepEqual(old.permissions[0].allow, ["mod.ban"]);
    assert.ok(!hasPermission(member, config, "logs.view"));
    assert.ok(!hasPermission(member, guildConfigSchema.parse({ everyone: [] }), "tickets.open"));
    assert.throws(() => guildConfigSchema.parse({ everyone: ["mod.ban"] }));
});

test("channel access: newcomers only verify, members follow the pattern, staff rooms stay private", () => {
    const template = { ViewChannel: true, SendMessages: true, AttachFiles: false, UseApplicationCommands: false, CreatePolls: null } as never;
    const room = (name: string, kind: "text" | "voice" = "text", denies: string[] = [], allows: string[] = [], tickets = false) =>
        planFor({ name, kind, tickets, everyoneDenies: (item) => denies.includes(item), memberAllows: (item) => allows.includes(item) }, template);

    const verify = room("verify", "text", ["SendMessages"])!;
    assert.ok(verify.everyone.ViewChannel && verify.everyone.SendMessages === false && !verify.member);
    assert.equal(room("staff-lounge", "text", ["ViewChannel"]), null);
    assert.ok(room("general", "text", ["ViewChannel"], ["ViewChannel"]), "a members' room that already refuses everyone is still handled");

    const media = room("media")!;
    assert.ok(media.member!.AttachFiles && media.member!.SendMessages);
    assert.ok(Object.values(media.everyone).every((value) => value === false));
    assert.equal(room("chat")!.member!.AttachFiles, false);
    assert.ok(room("bot-commands")!.member!.UseApplicationCommands);

    for (const quiet of [room("rules"), room("news", "text", ["SendMessages"])]) assert.equal(quiet!.member!.SendMessages, false);
    const support = room("get-support", "text", [], [], true)!.member!;
    assert.ok(support.SendMessages === false && support.SendMessagesInThreads === true);

    assert.ok(room("Lounge", "voice")!.member!.Connect);
    const counter = room("Members: 3", "voice", ["Connect"])!.member!;
    assert.ok(counter.ViewChannel && counter.Connect === false);

    // what a newcomer may look at, and nothing more
    const open = [room("welcome"), room("rules"), room("Members: 3", "voice", ["Connect"])];
    for (const plan of open) assert.ok(plan!.everyone.ViewChannel && plan!.everyone.SendMessages === false && plan!.everyone.Connect === false);
    assert.ok(open[0]!.everyone.ReadMessageHistory && !room("announcements")!.everyone.ViewChannel && !room("Lounge", "voice")!.everyone.ViewChannel);
});


test("welcome guide: tells a newcomer to verify, with buttons only for rooms they can open", () => {
    const room = (id: string, name: string, open: boolean) => [id, { id, name, isTextBased: () => true, isThread: () => false, permissionsFor: () => ({ has: () => open }) }] as const;
    const channels = new Map([room("1", "staff-announcement", false), room("2", "verify", true), room("3", "rules", true), room("4", "announcements", false), room("5", "get-support", false)]);
    const newcomer = {
        id: "99", displayName: "As`ha", joinedTimestamp: 1_700_000_000_000, displayAvatarURL: () => "https://cdn.discordapp.com/a.png",
        user: { username: "asha" }, guild: { id: "7", name: "Adda", memberCount: 12, channels: { cache: channels } },
    } as unknown as GuildMember;
    const config = guildConfigSchema.parse({ tickets: { channelId: "100000000000000005" } });
    config.tickets.channelId = "5";
    const message = welcomeGuide(newcomer, config, "", { url: "attachment://welcome.png", files: [] });
    const shown = JSON.stringify(message.components.map((item) => item.toJSON()));
    for (const part of ["Glad to have you here, As'ha!", "#12", "Open <#2> and press", "<#3>", "<#4>", "<#99>".replace("<#", "<@"), "channels/7/2", "channels/7/3", "attachment://welcome.png"]) assert.ok(shown.includes(part), part);
    assert.ok(!shown.includes("channels/7/5") && !shown.includes("<#1>"));
    assert.deepEqual(message.allowedMentions, { users: ["99"] });
});
