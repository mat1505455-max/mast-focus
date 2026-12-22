// The ships you can sail, and the coins that buy them. A finished minute is a coin, and a coin is never lost.
// The balance is worked out from the finished minutes and the ships owned, so there is no number to fall out of step.
(function (root) {
    const MF = root.MF = root.MF || {};

    const WOOD = '#8a5a33';
    const DARK = '#6b4626';
    const TRIM = '#c0905c';
    const CLOTH = '#fbf6ea';
    const SEAM = '#c79f63';
    const RED = '#b0573b';

    const mast = (x, top, width = 2.4) => `<path d="M${x} ${top}V-4" stroke="${DARK}" stroke-width="${width}" stroke-linecap="round"/>`;
    const sail = (d, color = CLOTH) => `<path d="${d}" fill="${color}" stroke="${color === CLOTH ? SEAM : DARK}" stroke-width="1.2" stroke-linejoin="round"/>`;
    const hull = (d, color = WOOD) => `<path d="${d}" fill="${color}"/>`;
    const line = (d, color = TRIM, width = 1.6) => `<path d="${d}" stroke="${color}" stroke-width="${width}" stroke-linecap="round" fill="none"/>`;
    const row = (from, step, n, draw) => Array.from({ length: n }, (_, i) => draw(from + i * step)).join('');

    // One square sail, bulging in the wind
    const square = (x, y, width, height, color) => sail(`M${x - width / 2} ${y}H${x + width / 2}Q${x + width / 2 + 3} ${y + height / 2} ${x + width / 2 + 1} ${y + height}Q${x} ${y + height - 2.5} ${x - width / 2 - 1} ${y + height}Q${x - width / 2 + 2.5} ${y + height / 2} ${x - width / 2} ${y}Z`, color);

    // Each is drawn around the point where it meets the water, about 70 wide and 60 high
    const ART = {
        fishing: mast(-2, -47) + sail('M1 -45Q17 -28 19 -13H1Z') + sail('M-5 -40Q-14 -25 -17 -13H-5Z')
            + hull('M-25 -12Q0 -4 25 -13Q24 2 13 6H-12Q-22 3 -25 -12Z') + line('M-23 -7Q0 1 23.5 -8'),
        dhow: mast(2, -48, 2.8) + sail('M-29 -17L24 -60Q31 -34 22 -14Q-3 -11 -29 -17Z') + line('M-31 -15L26 -62', DARK, 2) + line('M-9 -30Q8 -28 27 -34', SEAM, 1)
            + hull('M-31 -15H-19V-9Q4 -4 20 -9Q30 -13 40 -23Q35 -1 19 6H-19Q-29 2 -31 -15Z') + line('M-29 -6Q4 3 33 -11'),
        longship: mast(0, -58) + square(0, -53, 40, 34) + row(-13, 13, 3, (x) => `<path d="M${x - 3} -52.4H${x + 3}V-21.5H${x - 3}Z" fill="${RED}"/>`)
            + hull('M-33 -11Q0 0 33 -11Q39 -18 36 -28Q35 -33 39 -34Q45 -33 43 -25Q42 -4 23 5H-23Q-42 -4 -43 -25Q-45 -33 -39 -34Q-35 -33 -36 -28Q-39 -18 -33 -11Z')
            + row(-24, 9.6, 6, (x) => `<circle cx="${x}" cy="${-5.5 + 3 - Math.abs(x) * 0.12}" r="4" fill="${Math.round(x / 9.6) % 2 ? RED : '#dcbc8a'}" stroke="${DARK}" stroke-width="1"/>`),
        trireme: mast(-2, -58) + square(-2, -53, 38, 33) + line('M-20 -36Q0 -32 19 -36', '#dcbc8a', 3.4)
            + hull('M-34 -12Q0 -5 31 -12L47 1L33 5H-25Q-37 1 -37 -14Q-37 -27 -27 -31Q-31 -21 -34 -12Z') + line('M-35 -7Q0 0 37 -7')
            + row(-24, 7, 8, (x) => line(`M${x} -2L${x - 7} 10`, SEAM, 1.3)) + '<circle cx="31" cy="-4.5" r="2.6" fill="#fbf6ea"/><circle cx="31.5" cy="-4.5" r="1.2" fill="#33302b"/>',
        junk: [[-23, -40, 15, 24], [2, -60, 23, 44], [27, -44, 14, 27]].map(([x, top, width, height]) => mast(x, top - 4)
                + sail(`M${x - width * 0.45} ${top + 6}L${x + width * 0.35} ${top}Q${x + width * 0.75} ${top + height / 2} ${x + width * 0.55} ${top + height}H${x - width * 0.55}Z`, RED)
                + [0.3, 0.52, 0.75].map((at) => line(`M${x - width * 0.48} ${top + height * at + 3}L${x + width * 0.56} ${top + height * at}`, '#e3b48f', 1)).join('')).join('')
            + hull('M-37 -22H-25V-11Q0 -5 25 -12H37Q36 0 25 6H-23Q-33 3 -37 -22Z') + line('M-34 -9Q0 1 34 -7'),
        clipper: line('M30 -9L49 -19', DARK, 2) + sail('M27 -45L46 -18L29 -13Z') + [[-22, 20, -52], [0, 23, -61], [20, 19, -54]].map(([x, width, top]) => mast(x, top - 3, 2)
                + [[0.62, 0, 11], [0.82, 12.5, 13], [1, 27, 15]].map(([part, down, height]) => square(x, top + down, width * part, height)).join('')).join('')
            + hull('M-36 -13Q0 -6 38 -14Q31 0 23 6H-24Q-34 2 -36 -13Z', '#33434b') + line('M-35 -9Q0 -2 34 -9', '#dcbc8a', 1.4)
    };

    const SHIPS = [['fishing', 0], ['dhow', 100], ['longship', 300], ['trireme', 600], ['junk', 1000], ['clipper', 1800]]
        .map(([id, price]) => ({ id, price, art: ART[id] }));
    const FIRST = SHIPS[0].id;

    const get = (id) => SHIPS.find((ship) => ship.id === id) || SHIPS[0];
    const coins = (minutes, owned) => Math.max(0, minutes - owned.reduce((sum, id) => sum + get(id).price, 0));

    // Pure, like the engine: a fleet is { owned: [ids], sailing: id }
    const newFleet = () => ({ owned: [FIRST], sailing: FIRST });
    function buy(fleet, id, minutes) {
        if (fleet.owned.includes(id) || coins(minutes, fleet.owned) < get(id).price) return fleet;
        return { owned: [...fleet.owned, id], sailing: id };
    }
    const setSail = (fleet, id) => (fleet.owned.includes(id) ? { ...fleet, sailing: id } : fleet);

    MF.ships = { SHIPS, FIRST, get, coins, newFleet, buy, sail: setSail };
})(globalThis);
