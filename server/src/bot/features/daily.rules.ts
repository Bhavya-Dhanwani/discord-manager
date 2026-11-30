// calendar day in UTC, such as 2026-11-28
const dayOf = (time: number) => new Date(time).toISOString().slice(0, 10);

/**
 * Works out a daily claim: the streak grows on consecutive days, and the reward rises by a tenth
 * each day of a seven day cycle before starting again. Returns null if already claimed today.
 */
function dailyClaim(lastDay: string, streak: number, base: number, now = Date.now()) {
    const today = dayOf(now);
    if (lastDay === today) return null;
    const nextStreak = lastDay === dayOf(now - 86_400_000) ? streak + 1 : 1;
    const cycleDay = ((nextStreak - 1) % 7) + 1;
    return { today, streak: nextStreak, cycleDay, reward: Math.round(base * (1 + (cycleDay - 1) / 10)) };
}

export default dailyClaim;
