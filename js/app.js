// The web app. The rules live in engine.js and the words in strings.js; this file connects them to the page.
(function () {
    const { engine: E, mast: Mast, hold: Hold, voyages: Voyages, ships: Ships, push: Push, count: { count, countVisit }, t } = window.MF;

    const KEYS = {
        session: 'mast_focus_session',
        log: 'mast_focus_log',
        fleet: 'mast_focus_fleet',
        hiddenAt: 'mast_focus_hidden_at'
    };
    const MAX_LOG = 2000;
    const AWAY_ASK_AFTER = 20 * 1000;

    // localStorage throws in some private modes. The app then works until the tab is closed.
    const memory = {};
    const store = {
        get(key, fallback = null) {
            try {
                const raw = localStorage.getItem(key);
                if (raw === null) return fallback;
                try { return JSON.parse(raw); } catch (e) { return raw; }
            } catch (e) { return key in memory ? memory[key] : fallback; }
        },
        set(key, value) {
            memory[key] = value;
            try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* kept in memory */ }
        },
        remove(key) {
            delete memory[key];
            try { localStorage.removeItem(key); } catch (e) { /* kept in memory */ }
        }
    };

    const $ = (id) => document.getElementById(id);
    const isPhone = window.matchMedia('(pointer: coarse)').matches;

    let session = store.get(KEYS.session);
    let ended = null;       // the session shown on the end screen
    let screen = 'home';
    let turns = 0;          // rope wrapped so far while the button is held
    let shown = Ships.FIRST; // the ship being looked at
    let holdControl = null;

    const mast = Mast.create();
    document.body.append(mast);
    const dial = window.MF.dial.mount($('dial'), { onChange: () => tick() });

    const voyages = () => E.voyages(store.get(KEYS.log, []));
    const fleet = () => store.get(KEYS.fleet, null) || Ships.newFleet();

    function showCoins(el) {
        const n = Ships.coins(voyages().minutes, fleet().owned);
        el.querySelector('b').textContent = n;
        el.setAttribute('aria-label', t('shipCoins', { n }));
        return n;
    }

    // --- Screens ---

    const NIGHT = ['tied', 'beg', 'away'];

    const drawMast = () => Mast.update(mast, session ? Mast.turnsLeft(E.progress(session, Date.now())) : turns);

    const onEnter = {
        home() {
            const minutes = E.minutesToday(store.get(KEYS.log, []), Date.now());
            $('today').hidden = minutes < 1;
            $('today-time').textContent = t('todayTime', { minutes });
            showCoins($('coins'));
            $('coins').hidden = voyages().minutes < 1;
            $('dial').append(dial.el);
            dial.choose();
            holdControl = Hold.mountHold($('tie'), {
                label: t('tieMe'),
                onTick(held) { turns = held; drawMast(); },
                onDone: tie
            });
        },
        voyages() {
            const { count: n, minutes, finished } = voyages();
            $('voyages-number').textContent = n || '';
            $('voyages-title').textContent = t('voyagesTitle', { n });
            $('voyages-time').textContent = t('voyagesTime', { minutes });
            $('sea').innerHTML = Voyages.sea(finished);
        },
        ships() { shown = fleet().sailing; drawShips(); },
        tied() { $('timer').append(dial.el); $('notify').hidden = !Push.canAsk(); }, // the same dial, in the same place, now running out
        end() {
            const finished = ended.status === 'finished';
            $('end-title').textContent = t(finished ? 'finishedTitle' : 'releasedTitle');
            $('end-body').textContent = t(finished ? 'finishedBody' : 'releasedBody', { minutes: E.minutesTied(ended), pulls: ended.pulls.length, number: voyages().count });
            $('arrival').innerHTML = finished ? Voyages.arrival(ended) : '';
            $('arrival').hidden = !finished;
            $('share').hidden = !finished;
            $('share-status').textContent = '';
        }
    };

    function show(name, { focus = true } = {}) {
        if (holdControl) { holdControl.destroy(); holdControl = null; }
        turns = 0;
        screen = name;
        document.body.classList.toggle('night', NIGHT.includes(name) || !!session);
        document.querySelector('meta[name="theme-color"]').content = document.body.classList.contains('night') ? '#1f2c33' : '#f2ede4';
        document.querySelectorAll('[data-screen]').forEach((el) => { el.hidden = el.dataset.screen !== name; });
        if (onEnter[name]) onEnter[name]();
        tick();
        drawMast();
        if (focus) {
            window.scrollTo(0, 0);
            const heading = document.querySelector(`[data-screen="${name}"] h1`);
            heading.tabIndex = -1;
            heading.focus({ preventScroll: true });
        }
    }

    // --- The session ---

    function saveSession(next) {
        session = next;
        store.set(KEYS.session, session);
    }

    const notify = () => Push.start({
        endsAt: session.endsAt,
        ended: { title: t('finishedTitle'), body: t('noticeEnded', { minutes: session.minutes }) }
    });

    function tie() {
        saveSession(E.createSession({ minutes: dial.minutes, ship: fleet().sailing, now: Date.now() }));
        store.remove(KEYS.hiddenAt);
        show('tied');
        notify();
        count(`tied-${session.minutes}`);
    }

    function finish(done) {
        const log = store.get(KEYS.log, []);
        if (!log.some((v) => v.id === done.id)) { // another tab may have been first
            store.set(KEYS.log, [...log, done].slice(-MAX_LOG));
            count(done.status === 'finished' ? `finished-${done.minutes}` : 'untied');
        }
        session = null;
        ended = done;
        store.remove(KEYS.session);
        show('end');
        if (done.status === 'finished') {
            [523, 659, 784].forEach((note, i) => setTimeout(() => Hold.playTone(note, 0.5), i * 220));
            Hold.buzz([200, 100, 200, 100, 500]);
        }
    }

    // The time of day it ends completes the heading: "Tie me to the mast until 16:50"
    const showUntil = (at) => document.querySelectorAll('.until b').forEach((el) => { el.textContent = E.formatTime(at); });

    function tick() {
        const now = Date.now();
        if (!session) {
            showUntil(now + dial.minutes * E.MINUTE);
            document.title = screen === 'end' && ended.status === 'finished' ? t('finishedTitle') : 'Mast Focus';
            return;
        }
        const settled = E.settle(session, now);
        if (settled.status !== 'tied') { finish(settled); return; }

        const left = E.remainingMs(session, now);
        dial.countDown(left);
        showUntil(session.endsAt);
        document.title = `${E.formatClock(left)} · Mast Focus`;

        if (screen === 'beg') {
            const { phase, secondsLeft } = E.releaseState(session, now);
            if (phase === 'tied') { show('tied'); return; }
            $('leave').hidden = phase !== 'open';
            $('beg-status').textContent = phase === 'open'
                ? t('begOpen', { s: secondsLeft })
                : t('begWait', { s: E.formatClock(secondsLeft * 1000) });
        }
        drawMast();
    }

    // --- The ships ---

    function drawShips() {
        const { owned, sailing } = fleet();
        const coins = showCoins($('ships-coins'));
        const { price } = Ships.get(shown);
        const missing = price - coins;
        $('ships-title').textContent = t('shipName', { id: shown });
        $('ships-picture').innerHTML = Voyages.arrival({ ship: shown });
        $('ships-list').replaceChildren(...Ships.SHIPS.map(({ id }) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = `ship-choice${owned.includes(id) ? '' : ' locked'}`;
            button.innerHTML = Voyages.thumbnail(id);
            button.setAttribute('aria-label', t('shipName', { id }));
            button.setAttribute('aria-pressed', id === shown);
            button.addEventListener('click', () => {
                shown = id;
                drawShips();
                $('ships-list').querySelector('[aria-pressed="true"]').focus();
            });
            return button;
        }));
        const action = $('ships-action');
        action.disabled = shown === sailing || (!owned.includes(shown) && missing > 0);
        if (shown === sailing) action.textContent = t('shipSailing');
        else if (owned.includes(shown)) action.textContent = t('shipSail');
        else action.textContent = missing > 0 ? t('shipShort', { n: t('shipCoins', { n: missing }) }) : t('shipBuy', { price: t('shipCoins', { n: price }) });
    }

    // --- Leaving and coming back (phones only: on a computer, switching tabs is what working looks like) ---

    function onVisibility() {
        if (!isPhone) { tick(); return; }
        if (document.hidden) {
            if (session) store.set(KEYS.hiddenAt, Date.now());
            return;
        }
        askAboutAbsence();
    }

    function askAboutAbsence() {
        const hiddenAt = store.get(KEYS.hiddenAt);
        store.remove(KEYS.hiddenAt);
        tick(); // may finish the session
        if (session && hiddenAt && Date.now() - hiddenAt >= AWAY_ASK_AFTER) show('away');
    }

    // --- Events ---

    document.querySelectorAll('[data-go]').forEach((el) =>
        el.addEventListener('click', () => {
            if (el.dataset.go === 'ships') $('ships-back').dataset.go = screen; // the ships open from two places
            show(el.dataset.go);
        }));

    $('ships-action').addEventListener('click', () => {
        const before = fleet();
        const next = before.owned.includes(shown) ? Ships.sail(before, shown) : Ships.buy(before, shown, voyages().minutes);
        if (!before.owned.includes(shown) && next !== before) { Hold.unlockAudio(); Hold.playTone(660, 0.3); Hold.buzz(60); }
        store.set(KEYS.fleet, next);
        drawShips();
    });

    $('untie').addEventListener('click', () => { saveSession(E.requestRelease(session, Date.now())); show('beg'); });
    $('stay').addEventListener('click', () => { saveSession(E.stayTied(session)); show('tied'); });
    $('leave').addEventListener('click', () => {
        const next = E.release(session, Date.now());
        if (next.status !== 'released') return;
        finish(next);
        Push.cancel();
    });

    $('notify').addEventListener('click', async () => {
        const yes = await Push.ask();
        $('notify').hidden = !Push.canAsk();
        if (yes && session) notify();
    });

    $('away-locked').addEventListener('click', () => show('tied'));
    $('away-pulled').addEventListener('click', () => { saveSession(E.addPull(session, Date.now())); show('tied'); });

    $('share').addEventListener('click', async () => {
        $('share').disabled = true;
        try {
            const result = await window.MF.card.share({ minutes: E.minutesTied(ended), pulls: ended.pulls.length });
            $('share-status').textContent = result === 'saved' ? t('shareSaved') : '';
        } catch (e) {
            $('share-status').textContent = t('shareFailed');
        }
        $('share').disabled = false;
    });

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', () => { if (isPhone && session) store.set(KEYS.hiddenAt, Date.now()); });

    // Another tab changed the session
    window.addEventListener('storage', (e) => {
        if (e.key !== KEYS.session) return;
        const before = session;
        session = store.get(KEYS.session);
        if (session && !before) show('tied');
        else if (!session && before) {
            const done = store.get(KEYS.log, []).find((v) => v.id === before.id);
            if (done) finish(done); else show('home');
        } else tick();
    });

    // --- Start ---

    window.MF.applyStrings(document);
    show(session ? 'tied' : 'home', { focus: false });
    if (isPhone) askAboutAbsence();
    countVisit();
    setInterval(tick, 250);

    if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
