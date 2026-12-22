// Every word the user sees. A value is a string with {placeholders}, a list (one is picked at random, or by index),
// or a function of the variables. `npm run check` fails on a text that is missing or never used.
(function (root) {
    const MF = root.MF = root.MF || {};

    const count = (n, one, many) => (n === 1 ? `1 ${one}` : `${n} ${many}`);

    const STRINGS = {
        minutes: ({ n }) => count(n, 'minute', 'minutes'),
        holdLabel: 'Press and hold for {n} seconds',
        hold: 'Hold',
        holdCount: 'Keep holding · {n}',

        needMoment: 'I need a moment',
        desktop: 'Made for your phone. Scan to open.',
        slogan: 'Not willpower. Tactics.',
        homeTitle: 'Tie me to the mast for',
        dialLabel: 'Minutes',
        dialLeft: '{time} left',
        tiedTitle: 'Tied to the mast for',
        tieMe: 'Tie me up!',

        untie: 'Untie me',

        begTitle: 'Give it a minute.',
        begWait: 'The rope loosens in {s}',
        begOpen: 'The rope is loose for {s} more seconds. Your call.',
        stayTied: 'Stay tied',
        leave: 'Untie me now',

        awayTitle: 'Where were you?',
        awayLocked: 'The phone was locked',
        awayPulled: 'I got pulled in',

        finishedTitle: 'You stayed tied.',
        finishedBody: ({ minutes, pulls }) => `${count(minutes, 'minute', 'minutes')}, done.` +
            (pulls === 0 ? '' : ` You got pulled ${count(pulls, 'time', 'times')} and came back.`),
        releasedTitle: 'Untied early.',
        releasedBody: ({ minutes }) => (minutes < 1
            ? 'That was a short one. Try again whenever you want.'
            : `You got ${count(minutes, 'minute', 'minutes')} in, and that counts.`),
        share: 'Share',
        shareSaved: 'The card is in your downloads',
        shareFailed: "Couldn't create the card. Try another browser.",
        shareText: 'I tied myself to the mast for {minutes}. Not willpower. Tactics.',
        again: 'Go again',

        cardTop: 'I tied myself to the mast for',
        cardUnit: ({ n }) => (n === 1 ? 'minute' : 'minutes'),
        cardPulls: ({ n }) => (n === 0 ? 'And I stayed tied.' : `Pulled ${count(n, 'time', 'times')}. Stayed tied.`),

        logTitle: 'Log',
        logWeek: ({ sessions, minutes }) => (sessions === 0 ? 'Nothing this week yet.' : `This week: ${count(sessions, 'session', 'sessions')}, ${count(minutes, 'minute', 'minutes')}.`),
        logFinished: 'Stayed tied',
        logReleased: 'Untied early',
        logClear: 'Erase the log',
        logClearSure: 'Tap again to erase everything',

        linkIphone: 'iPhone setup',
        linkPrivacy: 'Privacy',

        anchorTitle: 'One slow breath.',
        taskDid: 'I did it',
        taskOther: 'Give me another',
        doneTitle: ['Nicely done.', 'Well done. The feed can wait.', 'Good. You can go back now.'],
        back: 'Back',

        pacerReady: 'Ready when you are',
        pacerStart: 'Start',
        pacerLeft: 'Time left',
        pacerOptional: '{label} (optional)',
        pacerHoldNote: 'Hold gently, or just keep breathing.',
        pacerRound: 'Round {a} of {b}',
        pacerDone: 'Done. Well done.'
    };

    // t('homeTitle') -> text. For a list, vars.i picks an entry (the last one repeats), otherwise it's random.
    function t(key, vars = {}) {
        let value = STRINGS[key];
        if (value === undefined) throw new Error(`Missing text: ${key}`);
        if (typeof value === 'function') return value(vars);
        if (Array.isArray(value)) {
            const i = vars.i === undefined ? Math.floor(Math.random() * value.length) : Math.min(vars.i, value.length - 1);
            value = value[i];
        }
        return value.replace(/\{(\w+)\}/g, (all, name) => (name in vars ? vars[name] : all));
    }

    // Fills every element that has data-t="key" (text) or data-t-placeholder="key"
    function applyStrings(rootEl) {
        rootEl.querySelectorAll('[data-t]').forEach((el) => { el.textContent = t(el.dataset.t); });
        rootEl.querySelectorAll('[data-t-placeholder]').forEach((el) => { el.placeholder = t(el.dataset.tPlaceholder); });
    }

    MF.SITE = 'https://mat1505455-max.github.io/mast-focus/';
    MF.STRINGS = STRINGS;
    MF.t = t;
    MF.applyStrings = applyStrings;
})(globalThis);
