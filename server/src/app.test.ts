// Checks the guards that answer before the database is touched.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import jwt from "jsonwebtoken";
import createApp from "./app.js";
import env from "./shared/config/env.config.js";
import { encrypt, decrypt } from "./shared/utils/crypto.util.js";

let server: Server;
let base = "";

before(() => new Promise<void>((resolve) => {
    server = createApp().listen(0, "127.0.0.1", () => {
        base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
        resolve();
    });
}));
after(() => { server.close(); });

const post = (url: string, body: object) =>
    fetch(base + url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

test("health check answers with security headers", async () => {
    // repeated query parameters exercise the parameter pollution guard
    const response = await fetch(`${base}/health?a=1&a=2`);
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-security-policy") ?? "", /default-src 'self'/);
});

test("private routes reject missing and forged tokens", async () => {
    assert.equal((await fetch(`${base}/bots`)).status, 401);
    const forged = jwt.sign({ userId: "x" }, "x".repeat(32));
    assert.equal((await fetch(`${base}/bots`, { headers: { authorization: `Bearer ${forged}` } })).status, 401);
});

test("a malformed bot token is refused before reaching Discord", async () => {
    const access = jwt.sign({ userId: "64b000000000000000000000" }, env.ACCESS_TOKEN_SECRET);
    const response = await fetch(`${base}/bots`, {
        method: "POST",
        headers: { authorization: `Bearer ${access}`, "content-type": "application/json" },
        body: JSON.stringify({ token: "not a token" }),
    });
    assert.equal(response.status, 400);
});

test("sign up validates input, including query injection attempts", async () => {
    assert.equal((await post("/auth/signup", { name: "Test", email: "a@example.test", password: "short" })).status, 400);
    assert.equal((await post("/auth/login", { email: { $ne: null }, password: "whatever1" })).status, 400);
});

test("unknown API routes return JSON 404", async () => {
    const response = await fetch(`${base}/nothing`);
    assert.equal(response.status, 404);
    assert.equal((await response.json() as { success: boolean }).success, false);
});

test("stored tokens are encrypted and tamper evident", () => {
    const sealed = encrypt("secret-value");
    assert.ok(!sealed.includes("secret-value"));
    assert.equal(decrypt(sealed), "secret-value");
    const [iv, tag, data] = sealed.split(".");
    const flipped = Buffer.from(data, "base64");
    flipped[0] ^= 1;
    assert.throws(() => decrypt([iv, tag, flipped.toString("base64")].join(".")));
});
