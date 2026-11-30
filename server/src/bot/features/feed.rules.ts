export interface FeedItem {
    id: string;
    title: string;
    link: string;
}

const entities: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'" };

const decode = (value: string) => value
    .replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, "$1")
    .replace(/&(#x?[0-9a-f]+|\w+);/gi, (whole, name: string) => {
        if (name[0] !== "#") return entities[name.toLowerCase()] ?? whole;
        const code = name[1].toLowerCase() === "x" ? parseInt(name.slice(2), 16) : Number(name.slice(1));
        return code <= 0x10ffff ? String.fromCodePoint(code) : whole;
    })
    .trim();

const tag = (block: string, name: string) => decode(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i").exec(block)?.[1] ?? "");

// the newest entries of an RSS or Atom feed, newest first; only the fields an announcement needs
function parseFeed(xml: string): FeedItem[] {
    const blocks = xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi) ?? [];
    return blocks.slice(0, 20).map((block) => {
        // Atom keeps the address in an attribute, RSS between the tags
        const href = /<link\b(?![^>]*rel=["'](?:self|edit|replies)["'])[^>]*href=["']([^"']+)["']/i.exec(block)?.[1];
        const link = href ? decode(href) : tag(block, "link");
        return {
            id: tag(block, "yt:videoId") || tag(block, "guid") || tag(block, "id") || link,
            title: tag(block, "title").slice(0, 250),
            link: /^https?:\/\//.test(link) ? link : "",
        };
    }).filter((item) => item.id);
}

// the channel id inside a YouTube address or channel page
const youtubeId = (text: string) =>
    /(?:^|\/channel\/|"channelId":"|"externalId":"|channel_id=)(UC[\w-]{22})(?![\w-])/.exec(text)?.[1] ?? "";

export { parseFeed, youtubeId };
