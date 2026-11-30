// Importing modules
import test from "node:test";
import assert from "node:assert/strict";
import { parseFeed, youtubeId } from "./features/feed.rules.js";

test("YouTube and RSS feeds are read", () => {
    const atom = `<feed><title>c</title><entry><id>yt:video:abc</id><yt:videoId>abc</yt:videoId><title>Tom &amp; Jerry</title>
        <link rel="alternate" href="https://www.youtube.com/watch?v=abc"/></entry></feed>`;
    assert.deepEqual(parseFeed(atom), [{ id: "abc", title: "Tom & Jerry", link: "https://www.youtube.com/watch?v=abc" }]);
    const rss = `<rss><channel><item><title><![CDATA[Hello]]></title><link>https://blog.test/1</link><guid>1</guid></item></channel></rss>`;
    assert.deepEqual(parseFeed(rss), [{ id: "1", title: "Hello", link: "https://blog.test/1" }]);
    assert.deepEqual(parseFeed("<html>nothing</html>"), []);
    assert.equal(parseFeed(`<item><guid>2</guid><link>javascript:alert(1)</link></item>`)[0].link, "");
});

test("channel ids are found in links and pages", () => {
    const id = `UC${"a".repeat(22)}`;
    for (const text of [id, `https://youtube.com/channel/${id}/videos`, `{"channelId":"${id}"}`]) assert.equal(youtubeId(text), id);
    assert.equal(youtubeId("@someone"), "");
});
