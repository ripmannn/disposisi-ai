export type SenderLike = {
    id: number;
    code: string;
    name: string;
};

/**
 * Normalise a value for comparison: lowercase, drop punctuation, collapse
 * whitespace. So "Direktur Metodologi Statistik dan Sains Data," and the master
 * row of the same name compare equal.
 */
function normalize(value: string): string {
    return value
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function levenshtein(a: string, b: string): number {
    const m = a.length;
    const n = b.length;

    if (m === 0) {
        return n;
    }

    if (n === 0) {
        return m;
    }

    let previous = Array.from({ length: n + 1 }, (_, i) => i);
    let current = Array.from({ length: n + 1 }, () => 0);

    for (let i = 1; i <= m; i++) {
        current[0] = i;

        for (let j = 1; j <= n; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            current[j] = Math.min(
                previous[j] + 1,
                current[j - 1] + 1,
                previous[j - 1] + cost,
            );
        }

        [previous, current] = [current, previous];
    }

    return previous[n];
}

function similarity(a: string, b: string): number {
    if (a === '' || b === '') {
        return 0;
    }

    if (a === b) {
        return 1;
    }

    return 1 - levenshtein(a, b) / Math.max(a.length, b.length);
}

/** Best score below this is treated as "not a match" so free text is kept. */
const THRESHOLD = 0.62;

/**
 * Find the master sender that best matches a free-text / OCR value. Matches by
 * division name or abbreviation, tolerating OCR typos, extra punctuation and
 * wrapped/truncated text. Returns null when nothing is close enough.
 */
export function findClosestSender<T extends SenderLike>(
    senders: T[],
    query: string,
): T | null {
    const needle = normalize(query);

    if (needle.length < 2) {
        return null;
    }

    let best: T | null = null;
    let bestScore = 0;

    for (const sender of senders) {
        const name = normalize(sender.name);
        const code = normalize(sender.code);

        let score = Math.max(
            similarity(needle, name),
            similarity(needle, code),
        );

        if (name === needle || code === needle) {
            score = 1;
        } else if (
            name.length >= 4 &&
            (name.includes(needle) || needle.includes(name))
        ) {
            // One value contains the other (e.g. OCR truncated the division).
            score = Math.max(score, 0.85);
        }

        if (score > bestScore) {
            bestScore = score;
            best = sender;
        }
    }

    return bestScore >= THRESHOLD ? best : null;
}
