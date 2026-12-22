const test = require('node:test');
const assert = require('node:assert/strict');
require('../../js/engine.js');
const E = globalThis.MF.engine;

const T0 = new Date(2026, 11, 21, 12, 0, 0).getTime();
const sec = (n) => n * 1000;
const min = (n) => n * E.MINUTE;
const tie = (minutes = 25) => E.createSession({ minutes, now: T0 });

test('a session is defined by timestamps and clamps its length', () => {
    const v = tie();
    assert.equal(v.endsAt - v.startedAt, min(25));
    assert.equal(E.clampMinutes(1), 5);
    assert.equal(E.clampMinutes(9999), 120);
    assert.equal(E.clampMinutes('nope'), 25);
    assert.equal(E.clampMinutes(-3), 25);
    assert.equal(E.progress(v, T0 + min(12.5)), 0.5);
});

test('it arrives at the planned time even when checked hours later', () => {
    const v = tie();
    assert.equal(E.settle(v, v.endsAt - 1).status, 'tied');
    const done = E.settle(v, v.endsAt + min(300));
    assert.equal(done.status, 'finished');
    assert.equal(E.minutesTied(done), 25);
    assert.equal(E.isTied(v, v.endsAt), false);
});

test('there is no exit without asking and waiting', () => {
    const v = tie();
    assert.equal(E.release(v, T0 + sec(5)), v);
    const asked = E.requestRelease(v, T0);
    assert.deepEqual(E.releaseState(asked, T0 + sec(1)), { phase: 'waiting', secondsLeft: 59 });
    assert.equal(E.release(asked, T0 + sec(59)).status, 'tied');
    assert.equal(E.releaseState(asked, T0 + sec(60)).phase, 'open');
    const out = E.release(asked, T0 + sec(61));
    assert.equal(out.status, 'released');
    assert.equal(out.endedAt, T0 + sec(61));
});

test('the exit closes again, and every request waits longer up to a cap', () => {
    let v = E.requestRelease(tie(), T0);
    assert.equal(E.releaseState(v, T0 + sec(120)).phase, 'tied');
    assert.equal(E.release(v, T0 + sec(120)).status, 'tied');
    v = E.requestRelease(v, T0 + sec(130));
    assert.equal(E.releaseState(v, T0 + sec(130)).secondsLeft, 120);
    v = E.requestRelease(E.stayTied(v), T0 + sec(140));
    assert.equal(E.releaseState(v, T0 + sec(140)).secondsLeft, 180);
    v = E.requestRelease(E.stayTied(v), T0 + sec(150));
    assert.equal(E.releaseState(v, T0 + sec(150)).secondsLeft, 180);
});

test('asking twice does not restart or shorten the wait', () => {
    const v = E.requestRelease(tie(), T0);
    assert.equal(E.requestRelease(v, T0 + sec(30)), v);
});

test('pulls: twice within half a minute counts once, none after the end', () => {
    let v = E.addPull(tie(), T0);
    v = E.addPull(v, T0 + sec(10));
    assert.equal(v.pulls.length, 1);
    v = E.addPull(v, T0 + sec(31));
    assert.equal(v.pulls.length, 2);
    assert.equal(E.addPull(v, v.endsAt), v);
});

test('voyages are the finished sessions', () => {
    const finished = E.settle(tie(), T0 + min(25));
    const early = { ...tie(), status: 'released', endedAt: T0 + min(10) };
    assert.deepEqual(E.voyages([finished, early, finished]), { count: 2, minutes: 50, finished: [{ minutes: 25, ship: undefined }, { minutes: 25, ship: undefined }] });
    assert.equal(E.voyages([]).count, 0);
});

test('the clock shows minutes and seconds', () => {
    assert.equal(E.formatClock(min(25)), '25:00');
    assert.equal(E.formatClock(min(90)), '90:00');
    assert.equal(E.formatClock(1), '00:01');
});

test('today: early endings count for what was done, and midnight cuts a session in two', () => {
    const at = (day, hour, minute) => new Date(2026, 11, day, hour, minute).getTime();
    const log = [
        { startedAt: at(20, 10, 0), endedAt: at(20, 11, 0) },
        { startedAt: at(20, 23, 40), endedAt: at(21, 0, 20) },
        { startedAt: at(21, 9, 0), endedAt: at(21, 9, 7), status: 'released' }
    ];
    assert.equal(E.minutesToday(log, at(21, 12, 0)), 27);
    assert.equal(E.minutesToday(log, at(22, 0, 0)), 0);
    assert.equal(E.formatTime(at(21, 9, 5)), '09:05');
});
