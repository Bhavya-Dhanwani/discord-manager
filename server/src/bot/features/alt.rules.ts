export interface Profile {
    id: string;
    names: string[];
    // the avatar hash; empty for the default picture
    avatar: string;
    createdAt: number;
    joinedAt: number | null;
    banned: boolean;
}

export const SUSPECT_SCORE = 50;

const HOUR = 3_600_000;
const NEW_ACCOUNT = 30 * 24 * HOUR;

// names without digits, spaces and decoration
const plain = (name: string) => name.normalize("NFKC").toLowerCase().replace(/[^\p{L}]/gu, "");

// whether one letter added, removed or changed turns one name into the other
function oneApart(a: string, b: string) {
    if (Math.abs(a.length - b.length) > 1) return false;
    let start = 0;
    while (start < a.length && a[start] === b[start]) start++;
    let end = 0;
    while (end < Math.min(a.length, b.length) - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++;
    return Math.max(a.length, b.length) - start - end <= 1;
}

/**
 * How alike two accounts look, from what Discord lets a bot see. It never sees addresses or
 * devices, so this points staff at pairs to check; it proves nothing by itself.
 */
function compare(a: Profile, b: Profile, now = Date.now()) {
    const reasons: string[] = [];
    let score = 0;
    const add = (points: number, reason: string) => { score += points; reasons.push(reason); };

    if (a.avatar && a.avatar === b.avatar) add(50, "Same profile picture");
    const left = a.names.map(plain).filter((name) => name.length >= 4);
    const right = b.names.map(plain).filter((name) => name.length >= 4);
    if (left.some((name) => right.includes(name))) add(40, "Names match");
    else if (left.some((name) => right.some((other) => name.length >= 5 && oneApart(name, other)))) add(30, "Names are nearly the same");

    // timing alone happens to strangers all the time, so it only adds to a likeness
    if (!score) return { score: 0, reasons };

    const apart = Math.abs(a.createdAt - b.createdAt);
    if (apart <= HOUR) add(25, "Accounts created within an hour");
    else if (apart <= 24 * HOUR) add(10, "Accounts created the same day");
    if (a.joinedAt && b.joinedAt && Math.abs(a.joinedAt - b.joinedAt) <= HOUR / 6) add(10, "Joined within ten minutes");
    if (now - Math.max(a.createdAt, b.createdAt) < NEW_ACCOUNT) add(10, "One account is new");
    if (a.banned !== b.banned) add(15, "One of them is banned");

    return { score: Math.min(score, 100), reasons };
}

export { compare, oneApart };
