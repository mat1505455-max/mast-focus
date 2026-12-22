// The web app. The rules live in engine.js and the words in strings.js; this file connects them to the page.
(function () {
    const { engine: E, mast: Mast, hold: Hold, t } = window.MF;

    const KEYS = {
        session: 'mast_focus_session',
        log: 'mast_focus_log',
        hiddenAt: 'mast_focus_hidden_at'
    };
    const MAX_LOG = 500;
    const LOG_ROWS = 8;
    const AWAY_ASK_AFTER = 20 * 1000;
    const WEEK = 7 * 24 * 60 * E.MINUTE;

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
    let holdControl = null;
    let taskControl = null;

    const mast = Mast.create();
    document.body.append(mast);
    const dial = window.MF.dial.mount($('dial'));

    // --- Screens ---

    const NIGHT = ['tied', 'beg', 'away'];

    const drawMast = () => Mast.update(mast, session ? Mast.turnsLeft(E.progress(session, Date.now())) : turns);

    const onEnter = {
        home() {
            $('dial').append(dial.el);
            dial.choose();
            holdControl = Hold.mountHold($('tie'), {
                label: t('tieMe'),
                onTick(held) { turns = held; drawMast(); },
                onDone: tie
            });
        },
        log: renderLog,
        tied() { $('timer').append(dial.el); }, // the same dial, in the same place, now running out
        end() {
            const finished = ended.status === 'finished';
            $('end-title').textContent = t(finished ? 'finishedTitle' : 'releasedTitle');
            $('end-body').textContent = t(finished ? 'finishedBody' : 'releasedBody', { minutes: E.minutesTied(ended), pulls: ended.pulls.length });
            $('share').hidden = !finished;
            $('share-status').textContent = '';
        },
        anchor() {
            $('anchor-title').textContent = t('anchorTitle');
            holdControl = Hold.mountHold($('anchor-hold'), {
                onDone: () => show('task')
            });
        },
        task: nextTask,
        done() { $('done-title').textContent = t('doneTitle'); }
    };

    function show(name, { focus = true } = {}) {
        if (holdControl) { holdControl.destroy(); holdControl = null; }
        if (taskControl) { taskControl.destroy(); taskControl = null; }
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

    const goBack = () => show(session ? 'tied' : 'home');

    function nextTask() {
        if (taskControl) taskControl.destroy();
        taskControl = Hold.mountTask({
            textEl: $('task-text'), extraEl: $('task-extra'),
            onDone: () => show('done')
        });
    }

    // --- The session ---

    function saveSession(next) {
        session = next;
        store.set(KEYS.session, session);
    }

    function tie() {
        saveSession(E.createSession({ minutes: dial.minutes, now: Date.now() }));
        store.remove(KEYS.hiddenAt);
        show('tied');
    }

    function finish(done) {
        const log = store.get(KEYS.log, []);
        if (!log.some((v) => v.id === done.id)) store.set(KEYS.log, [...log, done].slice(-MAX_LOG));
        session = null;
        ended = done;
        store.remove(KEYS.session);
        show('end');
        if (done.status === 'finished') {
            [523, 659, 784].forEach((note, i) => setTimeout(() => Hold.playTone(note, 0.5), i * 220));
            Hold.buzz([200, 100, 200, 100, 500]);
        }
    }

    const addPull = () => saveSession(E.addPull(session, Date.now()));

    function tick() {
        const now = Date.now();
        if (!session) {
            document.title = screen === 'end' && ended.status === 'finished' ? t('finishedTitle') : 'Mast Focus';
            return;
        }
        const settled = E.settle(session, now);
        if (settled.status !== 'tied') { finish(settled); return; }

        const left = E.remainingMs(session, now);
        dial.countDown(left);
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

    // --- The log ---

    function renderLog() {
        const log = store.get(KEYS.log, []);
        $('log-week').textContent = t('logWeek', E.summarize(log, Date.now() - WEEK));
        $('log-list').replaceChildren(...log.slice(-LOG_ROWS).reverse().map((v) => {
            const row = document.createElement('li');
            const cell = (tag, text) => row.append(Object.assign(document.createElement(tag), { textContent: text }));
            cell('strong', new Date(v.startedAt).toLocaleString('en', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }));
            cell('span', t(v.status === 'finished' ? 'logFinished' : 'logReleased'));
            cell('b', t('minutes', { n: E.minutesTied(v) }));
            return row;
        }));
        $('log-clear').hidden = !log.length;
        $('log-clear').textContent = t('logClear');
        delete $('log-clear').dataset.sure;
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
        el.addEventListener('click', () => (el.dataset.go === 'back' ? goBack() : show(el.dataset.go))));

    $('task-other').addEventListener('click', nextTask);

    $('untie').addEventListener('click', () => { saveSession(E.requestRelease(session, Date.now())); show('beg'); });
    $('stay').addEventListener('click', () => { saveSession(E.stayTied(session)); show('tied'); });
    $('leave').addEventListener('click', () => {
        const next = E.release(session, Date.now());
        if (next.status === 'released') finish(next);
    });

    $('away-locked').addEventListener('click', () => show('tied'));
    $('away-pulled').addEventListener('click', () => { addPull(); show('anchor'); });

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

    $('log-clear').addEventListener('click', () => {
        if (!$('log-clear').dataset.sure) {
            $('log-clear').dataset.sure = '1';
            $('log-clear').textContent = t('logClearSure');
            return;
        }
        store.remove(KEYS.log);
        renderLog();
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
    const params = new URLSearchParams(location.search);
    if (params.has('pulled')) {
        // Opened by the iPhone automation, right after a distracting app was launched
        history.replaceState(null, '', location.pathname);
        store.remove(KEYS.hiddenAt);
        if (session && E.isTied(session, Date.now())) addPull();
        show('anchor');
    } else {
        show(session ? 'tied' : 'home', { focus: false });
        if (isPhone) askAboutAbsence();
    }
    setInterval(tick, 250);

    if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
