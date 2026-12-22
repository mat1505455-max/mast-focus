// The rules of a session. Pure functions: state in, new state out, and time is always passed as `now` (ms).
(function (root) {
    const MF = root.MF = root.MF || {};

    const MINUTE = 60 * 1000;
    const RELEASE_WAITS = [60, 120, 180]; // seconds: every request waits longer
    const RELEASE_WINDOW = 60;            // seconds the exit stays open before it closes again
    const MIN_MINUTES = 5;
    const MAX_MINUTES = 120;
    const PULL_DEDUPE = 30 * 1000;
    const MAX_PULLS = 500;

    function clampMinutes(value) {
        const n = Math.round(Number(value));
        return Number.isFinite(n) && n > 0 ? Math.min(MAX_MINUTES, Math.max(MIN_MINUTES, n)) : 25;
    }

    function createSession({ minutes = 25, ship, now }) {
        const planned = clampMinutes(minutes);
        return {
            id: String(now),
            minutes: planned,
            ship,
            startedAt: now,
            endsAt: now + planned * MINUTE,
            status: 'tied', // 'tied' | 'finished' | 'released'
            endedAt: null,
            pulls: [],
            release: { requests: 0, requestedAt: null }
        };
    }

    const isTied = (v, now) => !!v && v.status === 'tied' && now < v.endsAt;
    const remainingMs = (v, now) => Math.max(0, v.endsAt - now);
    const progress = (v, now) => Math.min(1, Math.max(0, (now - v.startedAt) / (v.endsAt - v.startedAt)));

    // Turns a session whose time is up into a finished session. End time is the planned one, even if nobody was looking.
    function settle(v, now) {
        if (!v || v.status !== 'tied' || now < v.endsAt) return v;
        return { ...v, status: 'finished', endedAt: v.endsAt };
    }

    // Getting pulled into another app. Twice within half a minute counts once.
    function addPull(v, now) {
        if (!isTied(v, now)) return v;
        if (v.pulls.some((t) => now - t < PULL_DEDUPE)) return v;
        return { ...v, pulls: [...v.pulls, now].slice(-MAX_PULLS) };
    }

    const releaseWait = (requests) => RELEASE_WAITS[Math.min(Math.max(requests, 1), RELEASE_WAITS.length) - 1];

    // { phase: 'tied' | 'waiting' | 'open', secondsLeft }
    function releaseState(v, now) {
        const { requests, requestedAt } = v.release;
        if (requestedAt === null) return { phase: 'tied', secondsLeft: 0 };
        const opensAt = requestedAt + releaseWait(requests) * 1000;
        const closesAt = opensAt + RELEASE_WINDOW * 1000;
        if (now < opensAt) return { phase: 'waiting', secondsLeft: Math.ceil((opensAt - now) / 1000) };
        if (now < closesAt) return { phase: 'open', secondsLeft: Math.ceil((closesAt - now) / 1000) };
        return { phase: 'tied', secondsLeft: 0 };
    }

    function requestRelease(v, now) {
        if (!isTied(v, now) || releaseState(v, now).phase !== 'tied') return v;
        return { ...v, release: { requests: v.release.requests + 1, requestedAt: now } };
    }

    const stayTied = (v) => ({ ...v, release: { ...v.release, requestedAt: null } });

    function release(v, now) {
        if (!isTied(v, now) || releaseState(v, now).phase !== 'open') return v;
        return { ...v, status: 'released', endedAt: now };
    }

    const minutesTied = (v) => Math.max(0, Math.round((v.endedAt - v.startedAt) / MINUTE));

    // Finished sessions only. One that ended early is not held against anybody.
    function voyages(log) {
        const finished = log.filter((v) => v.status === 'finished').map(({ minutes, ship }) => ({ minutes, ship }));
        return { count: finished.length, minutes: finished.reduce((sum, v) => sum + v.minutes, 0), finished };
    }

    // Minutes tied since midnight. Leaving early still counts for the part that was done.
    function minutesToday(log, now) {
        const midnight = new Date(now).setHours(0, 0, 0, 0);
        const ms = log.reduce((sum, v) => sum + Math.max(0, v.endedAt - Math.max(v.startedAt, midnight)), 0);
        return Math.round(ms / MINUTE);
    }

    // The time of day, 24 hours: 16:50
    function formatTime(at) {
        const date = new Date(at);
        return [date.getHours(), date.getMinutes()].map((n) => String(n).padStart(2, '0')).join(':');
    }

    // Minutes and seconds, also above an hour: 90:00
    function formatClock(ms) {
        const total = Math.ceil(ms / 1000);
        const pad = (n) => String(n).padStart(2, '0');
        return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
    }

    MF.engine = {
        MINUTE, MIN_MINUTES, MAX_MINUTES, RELEASE_WAITS, RELEASE_WINDOW,
        clampMinutes, createSession, isTied, remainingMs, progress, settle, addPull, releaseWait,
        releaseState, requestRelease, stayTied, release, minutesTied, voyages, minutesToday,
        formatClock, formatTime
    };
})(globalThis);
