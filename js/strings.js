// Every word the user sees. A value is a string with {placeholders}, a list (one is picked at random, or by index),
// or a function of the variables. `npm run check` fails on a text that is missing or never used.
(function (root) {
    const MF = root.MF = root.MF || {};

    const count = (n, one, many) => (n === 1 ? `1 ${one}` : `${n} ${many}`);

    const duration = (minutes) => [
        minutes >= 60 && `${Math.floor(minutes / 60)} h`, minutes % 60 && `${minutes % 60} min`
    ].filter(Boolean).join(' ');

    const STRINGS = {
        minutes: ({ n }) => count(n, 'minute', 'minutes'),
        holdLabel: 'Press and hold for {n} seconds',
        holdCount: 'Keep holding · {n}',

        desktop: 'Made for your phone. Scan to open.',
        slogan: 'Not willpower. Tactics.',
        until: 'until',
        homeTitle: 'Tie me to the mast',
        todayTime: ({ minutes }) => duration(minutes),
        todayLabel: 'focused today',
        dialLabel: 'Minutes',
        dialLeft: '{time} left',
        tiedTitle: 'Tied to the mast',
        tieMe: 'Tie me up!',

        untie: 'Untie me',
        notify: 'Notify me when it ends',
        noticeTied: 'Tied to the mast until {time}',
        noticeEnded: ({ minutes }) => `${count(minutes, 'minute', 'minutes')}, ${count(minutes, 'coin', 'coins')}.`,

        begTitle: 'Give it a minute.',
        begWait: 'The rope loosens in {s}',
        begOpen: 'The rope is loose for {s} more seconds. Your call.',
        stayTied: 'Stay tied',
        leave: 'Untie me now',

        awayTitle: 'Where were you?',
        awayLocked: 'The phone was locked',
        awayPulled: 'I got pulled in',

        finishedTitle: 'You made it through!',
        finishedBody: ({ minutes, number, pulls }) => `${count(minutes, 'minute', 'minutes')}, ${count(minutes, 'coin', 'coins')}. Voyage number ${number}.` +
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
        cardPulls: ({ n }) => (n === 0 ? 'And I made it through.' : `Pulled ${count(n, 'time', 'times')}. Made it through.`),

        voyagesLink: 'Voyages',
        shipsLink: 'Ships',
        shipName: ({ id }) => ({
            fishing: 'Fishing boat', dhow: 'Arab dhow', longship: 'Viking longship', trireme: 'Greek trireme', junk: 'Chinese junk', clipper: 'Clipper'
        })[id],
        shipCoins: ({ n }) => count(n, 'coin', 'coins'),
        shipSailing: 'Your ship',
        shipSail: 'Sail this ship',
        shipBuy: 'Buy for {price}',
        shipShort: '{n} to go',
        voyagesTitle: ({ n }) => (n === 0 ? 'No voyages yet' : n === 1 ? 'voyage' : 'voyages'),
        voyagesTime: ({ minutes }) => (minutes === 0 ? 'Your first ship is waiting.' : `${duration(minutes)} at sea`),

        linkPrivacy: 'Privacy',

        back: 'Back'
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

    // Fills every element that has data-t="key" (text)
    function applyStrings(rootEl) {
        rootEl.querySelectorAll('[data-t]').forEach((el) => { el.textContent = t(el.dataset.t); });
    }

    MF.SITE = 'https://mat1505455-max.github.io/mast-focus/';
    MF.STRINGS = STRINGS;
    MF.t = t;
    MF.applyStrings = applyStrings;
})(globalThis);
