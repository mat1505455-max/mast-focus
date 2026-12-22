// Press-and-hold with vibration and the sound of the rope: one turn a second.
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

    // Fills `container` with a fresh hold button. onTick(n) gets the seconds held so far, and 0 again on early release.
    function mountHold(container, { label, onTick = () => {}, onDone }) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'hold';
        button.innerHTML = '<span class="hold-fill" aria-hidden="true"></span><span class="hold-label"></span>';
        button.setAttribute('aria-label', `${label} ${t('holdLabel', { n: HOLD_SECONDS })}`);
        container.replaceChildren(button);
        const showCount = (left) => {
            button.querySelector('.hold-label').textContent = left === null ? label : t('holdCount', { n: left });
        };
        showCount(null);
        let timer = null;
        let held = 0;
        let letGo = null; // stops the rope that is being pulled now

        // The first press also wakes the audio up, so the rope waits for it
        function pullRope(turn) {
            if (!audioCtx) return;
            const play = () => { letGo = MF.rope.play(audioCtx, turn); };
            if (audioCtx.state === 'running') play();
            else audioCtx.resume().then(() => { if (timer && turn === held + 1) play(); }).catch(() => {});
        }

        function reset() {
            clearTimeout(timer);
            timer = null;
            button.classList.remove('holding');
            showCount(null);
        }

        function start() {
            if (timer) return;
            unlockAudio();
            held = 0;
            showCount(HOLD_SECONDS);
            button.classList.add('holding');
            buzz([200, 100, 200]);
            timer = setInterval(() => {
                held++;
                onTick(held);
                if (held >= HOLD_SECONDS) {
                    reset();
                    buzz(500);
                    onDone();
                    return;
                }
                showCount(HOLD_SECONDS - held);
                buzz(100);
                pullRope(held + 1);
            }, 1000);
            pullRope(1);
        }

        function stop() {
            unlockAudio();
            if (!timer) return;
            reset();
            if (letGo) letGo();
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

    MF.hold = { HOLD_SECONDS, mountHold, unlockAudio, playTone, buzz };
})(globalThis);
