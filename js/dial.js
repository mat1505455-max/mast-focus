// The time dial: pull the rope around the ring to choose the time, then watch the same rope get shorter as it runs out.
// A full turn is 120 minutes, in steps of 5. It is a slider for keyboards and screen readers.
(function (root) {
    const MF = root.MF = root.MF || {};
    const { t } = MF;

    const { MIN_MINUTES: MIN, MAX_MINUTES: MAX } = MF.engine;
    const STEP = 5;
    const RADIUS = 104;
    const CENTER = 120;
    const DEAD_ZONE = 0.42; // near the middle a tiny movement is a huge angle, so presses there are ignored
    let count = 0;

    const snap = (minutes) => Math.min(MAX, Math.max(MIN, Math.round(minutes / STEP) * STEP));

    function point(radius, minutes) {
        const angle = minutes / MAX * 2 * Math.PI;
        return `${(CENTER + radius * Math.sin(angle)).toFixed(1)} ${(CENTER - radius * Math.cos(angle)).toFixed(1)}`;
    }

    // Twisted strands around the whole ring; a mask shows only the part that was pulled out
    const strands = (offset, color, width) => `<path stroke="${color}" stroke-width="${width}" d="${Array.from({ length: 104 }, (_, i) => {
        const at = i * MAX / 104 + offset;
        return `M${point(RADIUS - 8, at)}Q${point(RADIUS - 1, at + 0.2)} ${point(RADIUS + 8, at + 1.5)}`;
    }).join('')}"/>`;

    // Three waves inside the disc. Each is one period wider than the disc, so it can slide forever.
    const wave = (name, height, period) => `<path class="dial-wave ${name}" style="--period:${-period}px" d="M${20 - period} 0${
        Array.from({ length: Math.ceil(200 / period) + 2 }, () => `q${period / 4} ${-height} ${period / 2} 0t${period / 2} 0`).join('')}V220H${20 - period}Z"/>`;
    const FULL = 128;  // y of the water at 120 minutes, just under the number
    const EMPTY = 200; // and at 0

    function mount(container, { minutes = 25, onChange = () => {} } = {}) {
        const id = `dial${count++}`;
        const el = document.createElement('div');
        el.className = 'dial';
        el.innerHTML = `<svg viewBox="0 0 240 240" fill="none" aria-hidden="true">
            <mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="240" height="240">
                <circle class="dial-pulled" cx="120" cy="120" r="${RADIUS}" stroke="#fff" stroke-width="13" pathLength="${MAX}" transform="rotate(-90 120 120)"/>
            </mask>
            <clipPath id="${id}-disc"><circle cx="120" cy="120" r="86"/></clipPath>
            <circle class="dial-disc" cx="120" cy="120" r="86"/>
            <g clip-path="url(#${id}-disc)"><g class="dial-water">${wave('back', 62, 150)}${wave('middle', 44, 110)}${wave('front', 24, 170)}</g></g>
            <circle class="dial-track" cx="120" cy="120" r="${RADIUS}" stroke-width="3"/>
            <g mask="url(#${id})">
                <circle cx="120" cy="120" r="${RADIUS}" stroke="#d8b27a" stroke-width="14"/>
                ${strands(0, '#8a6436', 1.9)}${strands(0.45, '#f7e4bd', 1.4)}
            </g>
            <g class="dial-knob"><circle cx="120" cy="${CENTER - RADIUS}" r="14" fill="#a87747" stroke="#5a3a20" stroke-width="1.8"/>
                <circle cx="120" cy="${CENTER - RADIUS}" r="5.5" fill="#d8b27a" stroke="#5a3a20" stroke-width="1.2"/></g>
            <text class="dial-number" x="120" y="112" text-anchor="middle"></text>
        </svg>`;
        container.replaceChildren(el);

        // The rope and the water follow the same number, whether it is being chosen or running out
        function draw(left, text) {
            el.querySelector('.dial-number').textContent = text;
            el.querySelector('.dial-pulled').setAttribute('stroke-dasharray', `${left} ${MAX * 2}`);
            el.querySelector('.dial-knob').setAttribute('transform', `rotate(${left / MAX * 360} 120 120)`);
            el.querySelector('.dial-water').style.transform = `translateY(${EMPTY - (EMPTY - FULL) * Math.sqrt(left / MAX)}px)`;
        }

        let value = snap(minutes);
        let counting = null;

        function choose() {
            if (counting === false) return;
            counting = false;
            el.classList.remove('counting');
            el.tabIndex = 0;
            el.setAttribute('role', 'slider');
            el.setAttribute('aria-label', t('dialLabel'));
            el.setAttribute('aria-valuemin', MIN);
            el.setAttribute('aria-valuemax', MAX);
            show();
        }

        function show() {
            el.setAttribute('aria-valuenow', value);
            el.setAttribute('aria-valuetext', t('minutes', { n: value }));
            draw(value, MF.engine.formatClock(value * MF.engine.MINUTE));
        }

        function countDown(ms) {
            if (!counting) {
                counting = true;
                el.classList.add('counting');
                el.removeAttribute('tabindex');
                ['valuemin', 'valuemax', 'valuenow', 'valuetext'].forEach((name) => el.removeAttribute(`aria-${name}`));
                el.setAttribute('role', 'timer');
            }
            const text = MF.engine.formatClock(ms);
            el.setAttribute('aria-label', t('dialLeft', { time: text }));
            draw(ms / MF.engine.MINUTE, text);
        }

        function set(next) {
            next = snap(next);
            if (next === value) return;
            value = next;
            show();
            MF.hold.buzz(8);
            onChange(value);
        }

        // Where the pointer is: minutes around the ring, and distance from the middle (1 = the edge)
        function read(e) {
            const box = el.getBoundingClientRect();
            const x = (e.clientX - box.left) / box.width * 2 - 1;
            const y = (e.clientY - box.top) / box.height * 2 - 1;
            return { at: (Math.atan2(x, -y) / (2 * Math.PI) + 1) % 1 * MAX, distance: Math.hypot(x, y) };
        }

        // The pull follows the movement and not the position, so crossing the top never jumps between 5 and 120
        let last = null;
        let pulled = 0;
        const shortest = (delta) => ((delta + MAX * 1.5) % MAX) - MAX / 2;
        el.addEventListener('pointerdown', (e) => {
            const { at, distance } = read(e);
            if (counting || e.button !== 0 || distance < DEAD_ZONE || distance > 1.1) return;
            el.setPointerCapture(e.pointerId);
            last = at;
            const nearTop = at < STEP || at > MAX - STEP;
            pulled = nearTop ? (value > MAX / 2 ? MAX : MIN) : at;
            set(pulled);
        });
        el.addEventListener('pointermove', (e) => {
            if (last === null) return;
            const { at } = read(e);
            pulled += shortest(at - last);
            last = at;
            set(pulled);
        });
        ['pointerup', 'pointercancel'].forEach((type) => el.addEventListener(type, () => { last = null; }));

        const KEYS = {
            ArrowRight: () => value + STEP, ArrowUp: () => value + STEP, ArrowLeft: () => value - STEP, ArrowDown: () => value - STEP,
            PageUp: () => value + 15, PageDown: () => value - 15, Home: () => MIN, End: () => MAX
        };
        el.addEventListener('keydown', (e) => {
            if (counting || !KEYS[e.key]) return;
            e.preventDefault();
            set(KEYS[e.key]());
        });

        choose();
        return { el, choose, countDown, get minutes() { return value; } };
    }

    MF.dial = { mount };
})(globalThis);
