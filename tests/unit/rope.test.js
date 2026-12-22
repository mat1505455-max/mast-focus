const test = require('node:test');
const assert = require('node:assert/strict');
require('../../js/rope.js');

const { samples, SECONDS, BITE } = globalThis.MF.rope;
const RATE = 48000;
const loudness = (data, from, to) => {
    const part = data.slice(from * RATE, to * RATE);
    return Math.sqrt(part.reduce((sum, x) => sum + x * x, 0) / part.length);
};

test('every turn of the rope is a clean sound, and each is louder than the one before', () => {
    let before = 0;
    for (let turn = 1; turn <= 5; turn++) {
        const data = samples(turn, RATE);
        assert.equal(data.length, SECONDS * RATE);
        const peak = data.reduce((max, x) => Math.max(max, Math.abs(x)), 0);
        assert.ok(peak > before && peak < 0.95, `turn ${turn} peaks at ${peak}`);
        assert.ok(loudness(data, 0.2, 0.8) > 0.02, `turn ${turn} is heard dragging`);
        assert.ok(loudness(data, BITE, BITE + 0.08) > 0.04, `turn ${turn} is heard closing`);
        assert.ok(Math.abs(data[0]) < 0.001 && Math.abs(data.at(-1)) < 0.001, 'no clicks');
        before = peak;
    }
});
