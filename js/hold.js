// Press-and-hold with sound and vibration, plus the "small thing" task control.
(function (root) {
    const MF = root.MF = root.MF || {};
    const { t } = MF;
    const HOLD_SECONDS = 5;

    let audioCtx = null;

    // iOS keeps audio locked until a user gesture and can interrupt it later, so this runs on every press and release
    function unlockAudio() {
        try {
            const Ctx = root.AudioContext || root.webkitAudioContext;
            if (!Ctx) return;
            if (!audioCtx) audioCtx = new Ctx();
            if (audioCtx.state !== 'running') audioCtx.resume().catch(() => {});
        } catch (e) { /* sound is optional */ }
    }

    function playTone(frequency, seconds) {
        if (!audioCtx || audioCtx.state !== 'running') return;
        try {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            const now = audioCtx.currentTime;
            osc.frequency.value = frequency;
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.exponentialRampToValueAtTime(0.2, now + 0.02); // short fades avoid clicks
            gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
            osc.connect(gain).connect(audioCtx.destination);
            osc.start(now);
            osc.stop(now + seconds + 0.05);
        } catch (e) { /* sound is optional */ }
    }

    function buzz(pattern) {
        try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) { /* no vibration on iOS */ }
    }

    // With a label it is a wide button that fills up, otherwise a circle
    const barMarkup = '<span class="hold-fill" aria-hidden="true"></span><span class="hold-label"></span>';
    const circleMarkup = `
        <span class="hold-disc" aria-hidden="true"></span>
        <svg class="hold-ring" viewBox="0 0 100 100" aria-hidden="true">
            <circle class="track" cx="50" cy="50" r="46"></circle>
            <circle class="bar" cx="50" cy="50" r="46" pathLength="100"></circle>
        </svg>
        <span class="hold-count"></span>`;

    // Fills `container` with a fresh hold button. onTick(n) gets the seconds held so far, and 0 again on early release.
    function mountHold(container, { label = '', onTick = () => {}, onDone }) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `hold ${label ? 'hold-bar' : 'hold-circle'}`;
        button.innerHTML = label ? barMarkup : circleMarkup;
        button.setAttribute('aria-label', `${label} ${t('holdLabel', { n: HOLD_SECONDS })}`.trim());
        container.replaceChildren(button);
        const showCount = (left) => {
            if (label) button.querySelector('.hold-label').textContent = left === null ? label : t('holdCount', { n: left });
            else button.querySelector('.hold-count').textContent = left === null ? t('hold') : left;
        };
        showCount(null);
        let timer = null;

        function reset() {
            clearTimeout(timer);
            timer = null;
            button.classList.remove('holding');
            showCount(null);
        }

        function start() {
            if (timer) return;
            unlockAudio();
            let held = 0;
            showCount(HOLD_SECONDS);
            button.classList.add('holding');
            playTone(440, 0.15);
            buzz([200, 100, 200]);
            timer = setInterval(() => {
                held++;
                onTick(held);
                if (held >= HOLD_SECONDS) {
                    reset();
                    buzz(500);
                    playTone(660, 0.4);
                    onDone();
                    return;
                }
                showCount(HOLD_SECONDS - held);
                buzz(100);
                playTone(440, 0.1);
            }, 1000);
        }

        function stop() {
            unlockAudio();
            if (!timer) return;
            reset();
            buzz(0);
            onTick(0);
        }

        const isKey = (e) => e.key === ' ' || e.key === 'Enter';
        button.addEventListener('pointerdown', (e) => { if (e.button === 0) start(); });
        ['pointerup', 'pointercancel', 'pointerleave', 'blur'].forEach((type) => button.addEventListener(type, stop));
        button.addEventListener('keydown', (e) => { if (isKey(e)) { e.preventDefault(); if (!e.repeat) start(); } });
        button.addEventListener('keyup', (e) => { if (isKey(e)) stop(); });
        button.addEventListener('contextmenu', (e) => e.preventDefault()); // long press on Android

        return { button, destroy: reset };
    }

    // Shows a random task in textEl and its control (pacer, or "I did it", which opens after 5s) in extraEl
    function mountTask({ textEl, extraEl, onDone, task = MF.tasks.randomTask() }) {
        textEl.textContent = task.text;
        extraEl.replaceChildren();

        if (MF.pacer.taskKind(task) !== 'plain') {
            const pacer = MF.pacer.createPacer(task, { onDone });
            extraEl.append(pacer.el);
            return pacer;
        }

        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'primary did-it';
        button.disabled = true;
        button.textContent = t('taskDid');
        const timer = setTimeout(() => { button.disabled = false; }, HOLD_SECONDS * 1000);
        button.addEventListener('click', onDone);
        extraEl.append(button);
        return { destroy() { clearInterval(timer); } };
    }

    MF.hold = { HOLD_SECONDS, mountHold, mountTask, unlockAudio, playTone, buzz };
})(globalThis);
