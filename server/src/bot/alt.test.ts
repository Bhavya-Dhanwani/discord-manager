// Importing modules
import test from "node:test";
import assert from "node:assert/strict";
import { compare, oneApart, SUSPECT_SCORE, Profile } from "./features/alt.rules.js";

const NOW = Date.now();
const DAY = 86_400_000;
const account = (changes: Partial<Profile>): Profile => ({
    id: "1", names: ["someone"], avatar: "", createdAt: NOW - 900 * DAY, joinedAt: null, banned: false, ...changes,
});

test("names one letter apart are recognised", () => {
    assert.ok(oneApart("rahul", "rahull"));
    assert.ok(oneApart("rahul", "rahil"));
    assert.ok(!oneApart("rahul", "rohit"));
});

test("alike accounts are flagged, strangers are not", () => {
    const banned = account({ names: ["DarkWolf"], banned: true });
    const back = account({ id: "2", names: ["dark_wolf99"], createdAt: NOW - 2 * DAY });
    assert.ok(compare(banned, back, NOW).score >= SUSPECT_SCORE);
    assert.ok(compare(account({ avatar: "abc" }), account({ names: ["other"], avatar: "abc" }), NOW).score >= SUSPECT_SCORE);
    // two new accounts made and joining together, with nothing else in common
    const first = account({ names: ["apple"], createdAt: NOW, joinedAt: NOW });
    const second = account({ names: ["zebra"], createdAt: NOW, joinedAt: NOW, banned: true });
    assert.equal(compare(first, second, NOW).score, 0);
    assert.equal(compare(account({ names: ["abc"] }), account({ names: ["abc"] }), NOW).score, 0, "very short names prove nothing");
});
