const test = require('node:test');
const assert = require('node:assert/strict');
require('../../js/ships.js');
const S = globalThis.MF.ships;

test('a ship is bought with finished minutes, once', () => {
    const start = S.newFleet();
    assert.equal(S.coins(99, start.owned), 99);
    assert.equal(S.buy(start, 'dhow', 99), start); // one coin short
    const fleet = S.buy(start, 'dhow', 130);
    assert.deepEqual(fleet, { owned: ['fishing', 'dhow'], sailing: 'dhow' });
    assert.equal(S.coins(130, fleet.owned), 30);
    assert.equal(S.buy(fleet, 'dhow', 1000), fleet);
});

test('only an owned ship can sail', () => {
    const fleet = S.buy(S.newFleet(), 'dhow', 100);
    assert.equal(S.sail(fleet, 'clipper'), fleet);
    assert.equal(S.sail(fleet, 'fishing').sailing, 'fishing');
});

test('an unknown ship, or a voyage from before there were ships, is the first ship', () => {
    assert.equal(S.get(undefined).id, S.FIRST);
    assert.equal(S.SHIPS[0].price, 0);
});
