// The sound of the rope: it creaks around the wood for almost a second as it is pulled, and bites when the turn closes.
// There is no steady noise in it, because that sounds like the sea: the rope is only heard in separate small slips.
// Every turn is tighter, so it is higher, louder and creaks more. The sound is worked out here, so there is no audio file.
(function (root) {
    const MF = root.MF = root.MF || {};

    const SECONDS = 1.25;
    const BITE = 0.96; // when the turn closes, together with the picture

    // A resonance: what the wood and the rope do to a sound
    function resonator(rate, frequency, width) {
        const r = Math.exp(-Math.PI * width / rate);
        const a = 2 * r * Math.cos(2 * Math.PI * frequency / rate);
        const gain = 1 - r;
        let y1 = 0;
        let y2 = 0;
        return (x) => {
            const y = gain * x + a * y1 - r * r * y2;
            y2 = y1;
            y1 = y;
            return y;
        };
    }

    // The samples of one turn, 1 to 5
    function samples(turn, rate) {
        let seed = 7 + turn * 101;
        const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        const tight = (turn - 1) / 4;
        const length = Math.round(SECONDS * rate);
        const [dragging, creaks, bite] = [0, 1, 2].map(() => new Float32Array(length));

        const fibres = [resonator(rate, 700 + tight * 250, 700), resonator(rate, 1900 + tight * 500, 1500)];
        const wood = [[230, 45], [410 + tight * 60, 60], [890 + tight * 120, 110], [1480 + tight * 200, 190]].map(([f, w]) => resonator(rate, f, w));
        const knock = [resonator(rate, 95 + tight * 20, 22), resonator(rate, 240, 60)];

        let slip = 0;      // counts up to 1, then the rope slips a little: many slips a second are a creak
        let next = 1;
        let fibre = 0;
        for (let i = 0; i < length; i++) {
            const at = i / rate;
            const pull = Math.min(1, at / BITE);
            const noise = random() * 2 - 1;

            // Dragging: single fibres that catch and let go, a few milliseconds each, with silence between them
            if (at < BITE && random() < (30 + 60 * pull) / rate) fibre = 0.3 + random() * 0.7;
            fibre *= 1 - 260 / rate;
            const drag = fibre * Math.min(1, pull * 6);
            dragging[i] = (fibres[0](noise) * 1.5 + fibres[1](noise) * 0.8) * drag;

            // Creaking: most of the sound. It grows as the rope is pulled, and slows down as it gets tight
            const creaking = Math.min(1, 0.25 + pull) * Math.min(1, pull * 8) * (at < BITE ? 1 : Math.exp(-(at - BITE) * 16));
            slip += (78 - 48 * pull + tight * 22) / rate;
            let push = 0;
            if (slip >= next) { slip -= next; next = 0.75 + random() * 0.5; push = creaking * (0.6 + random() * 0.4); }
            creaks[i] = wood.reduce((sum, ring) => sum + ring(push), 0);

            // The bite: a dull knock on the wood
            const since = at - BITE;
            const hit = since >= 0 && since < 0.006 ? 1 : 0;
            bite[i] = knock[0](hit) + knock[1](hit) * 0.6;
        }
        // Each layer is brought to the same peak first, so the mix is these three numbers
        const loudest = (data) => data.reduce((max, x) => Math.max(max, Math.abs(x)), 0);
        const layers = [[dragging, 0.3], [creaks, 0.75 + tight * 0.2], [bite, 0.7 + tight * 0.2]].map(([data, level]) => [data, level / loudest(data)]);
        const out = new Float32Array(length).map((_, i) => layers.reduce((sum, [data, gain]) => sum + data[i] * gain, 0));
        const loud = (0.5 + tight * 0.3) / loudest(out);
        const fade = rate * 0.03;
        for (let i = 0; i < out.length; i++) out[i] *= loud * Math.min(1, i / fade, (out.length - 1 - i) / fade);
        return out;
    }

    // Plays one turn and returns a function that lets go of the rope
    const buffers = {};
    function play(ctx, turn) {
        const key = `${turn}-${ctx.sampleRate}`;
        if (!buffers[key]) {
            const data = samples(turn, ctx.sampleRate);
            buffers[key] = ctx.createBuffer(1, data.length, ctx.sampleRate);
            buffers[key].getChannelData(0).set(data);
        }
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        source.buffer = buffers[key];
        source.connect(gain).connect(ctx.destination);
        source.start();
        return () => {
            gain.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
            source.stop(ctx.currentTime + 0.2);
        };
    }

    MF.rope = { SECONDS, BITE, samples, play };
})(globalThis);
