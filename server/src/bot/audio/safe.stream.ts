// Importing modules
import { lookup } from "node:dns";
import http, { IncomingMessage } from "node:http";
import https from "node:https";
import { BlockList, isIP, LookupFunction } from "node:net";
import BotError from "../core/errors.js";

// address ranges that point inside the host or its private network
const blocked = new BlockList();
for (const [network, bits] of [
    ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
    ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24],
    ["203.0.113.0", 24], ["224.0.0.0", 3],
] as const) blocked.addSubnet(network, bits, "ipv4");

// for IPv6 only ordinary global addresses are allowed, minus tunnels that can wrap private ones
const global6 = new BlockList();
global6.addSubnet("2000::", 3, "ipv6");
const tunnels6 = new BlockList();
for (const [network, bits] of [["2001::", 32], ["2001:db8::", 32], ["2002::", 16]] as const) tunnels6.addSubnet(network, bits, "ipv6");

function isPublicAddress(address: string) {
    const family = isIP(address);
    if (family === 4) return !blocked.check(address, "ipv4");
    return family === 6 && global6.check(address, "ipv6") && !tunnels6.check(address, "ipv6");
}

// resolves a host name and refuses it if any answer is private; used for the actual connection
const publicLookup: LookupFunction = (hostname, options, callback) => {
    lookup(hostname, { ...options, all: true }, (error, addresses) => {
        if (!error && (!addresses.length || !addresses.every((item) => isPublicAddress(item.address)))) {
            error = new Error("Address not allowed");
        }
        if (error) return callback(error, "", 4);
        if (options.all) return callback(null, addresses);
        callback(null, addresses[0].address, addresses[0].family);
    });
};

/**
 * Opens an audio file or radio stream from a link a member typed. Links into the server's own
 * network are refused, including through redirects and DNS answers, so the bot cannot be used to
 * reach internal services.
 */
const AUDIO = {
    types: /^(audio\/(?!.*mpegurl)|video\/|application\/(ogg|octet-stream))/i,
    refusal: "That link is not a playable audio file or stream. YouTube and Spotify links do not work.",
};

function openStream(link: string, redirects = 3, accept = AUDIO): Promise<IncomingMessage> {
    return new Promise((resolve, reject) => {
        const url = URL.canParse(link) ? new URL(link) : null;
        if (!url || (url.protocol !== "http:" && url.protocol !== "https:") || url.username || url.password) {
            return reject(new BotError("Give a direct http or https link to an audio file or radio stream."));
        }
        const host = url.hostname.replace(/^\[|\]$/g, "");
        // literal addresses skip the lookup, so they are checked here
        if (isIP(host) && !isPublicAddress(host)) return reject(new BotError("That address is not allowed."));

        const request = (url.protocol === "https:" ? https : http).get(url, { lookup: publicLookup, timeout: 10_000, headers: { "User-Agent": "DiscordBotManager" } }, (response) => {
            const status = response.statusCode ?? 0;
            const next = response.headers.location;
            if (status >= 300 && status < 400 && next) {
                response.destroy();
                if (!redirects) return reject(new BotError("That link redirects too many times."));
                return resolve(openStream(new URL(next, url).href, redirects - 1, accept));
            }
            const type = response.headers["content-type"] ?? "";
            if (status !== 200 || !accept.types.test(type)) {
                response.destroy();
                return reject(new BotError(accept.refusal));
            }
            resolve(response);
        });
        request.on("timeout", () => request.destroy(new Error("Timed out")));
        request.on("error", () => reject(new BotError("I could not open that link.")));
    });
}

// reads a web page or feed with the same protection, up to a size limit
async function fetchText(link: string, limit = 3_000_000) {
    const response = await openStream(link, 3, { types: /xml|rss|atom|html|^text\//i, refusal: "That link did not return a feed." });
    // a server that never finishes must not hold the check open
    const timer = setTimeout(() => response.destroy(), 15_000);
    try {
        const chunks: Buffer[] = [];
        let size = 0;
        for await (const chunk of response) {
            chunks.push(chunk);
            size += chunk.length;
            if (size > limit) break;
        }
        return Buffer.concat(chunks).toString("utf8");
    } finally {
        clearTimeout(timer);
        response.destroy();
    }
}

export { fetchText, isPublicAddress };
export default openStream;
