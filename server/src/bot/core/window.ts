/**
 * Counts how often something happened per key inside a sliding time window.
 * Used for spam, raid and nuke detection.
 */
class SlidingWindow {
    private hits = new Map<string, number[]>();

    // records a hit and returns how many fall inside the window, including this one
    hit(key: string, windowMs: number, now = Date.now()) {
        const recent = (this.hits.get(key) ?? []).filter((time) => now - time < windowMs);
        recent.push(now);
        this.hits.set(key, recent);
        // keeping memory bounded by dropping the oldest keys
        if (this.hits.size > 10_000) this.hits.delete(this.hits.keys().next().value!);
        return recent.length;
    }

    reset(key: string) {
        this.hits.delete(key);
    }
}

export default SlidingWindow;
