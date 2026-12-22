// The voyages: every finished session is a ship on your sea, the one you sailed. A longer session is a bigger one.
(function (root) {
    const MF = root.MF = root.MF || {};

    const ROW = 3;       // ships in a row
    const MAX_ROWS = 6;  // the number above the sea counts all of them, the picture shows the latest
    const MIN_ROWS = 3;
    const WIDTH = 280;
    const HEIGHT = 380;

    const art = (id) => MF.ships.get(id).art;
    const size = (minutes) => 0.62 + 0.48 * Math.sqrt(minutes / MF.engine.MAX_MINUTES);

    const wave = (y, shift) => `M${-60 + shift} ${y}${'q17.5 -9 35 0t35 0'.repeat(6)}V${HEIGHT}H-60Z`;

    // `finished` holds { minutes, ship } for each finished session, oldest first
    function sea(finished) {
        const shown = finished.slice(-ROW * MAX_ROWS).reverse(); // the newest sails in front
        const rows = Math.max(MIN_ROWS, Math.ceil(shown.length / ROW));
        let html = '';
        for (let row = rows - 1; row >= 0; row--) {
            const depth = 1 - row * 0.1;
            const y = HEIGHT - 92 - row * 45;
            shown.slice(row * ROW, row * ROW + ROW).forEach(({ minutes, ship }, i) => {
                const x = WIDTH / 2 + ([0, -78, 78][i] + (row % 2 ? 16 : -6)) * depth; // the middle one first
                html += `<g transform="translate(${x.toFixed(1)} ${y + (i ? 4 : 0)}) scale(${(size(minutes) * depth).toFixed(2)})"><g class="ship" style="animation-delay:${-(row * 1.3 + i * 0.9).toFixed(1)}s">${art(ship)}</g></g>`;
            });
            html += `<path class="sea ${['front', 'middle', 'back'][Math.min(row, 2)]}" d="${wave(y + 2, row * 23 % 60)}"/>`;
        }
        return picture(html, HEIGHT);
    }

    // One ship on a strip of water: at the end of a session, and when choosing a ship
    const arrival = ({ minutes = MF.engine.MAX_MINUTES, ship }) => picture(`<g class="sail-in"><g transform="translate(140 98) scale(${(size(minutes) * 1.25).toFixed(2)})"><g class="ship">${art(ship)}</g></g></g>
        <path class="sea middle" d="${wave(98, 0)}"/><path class="sea front" d="${wave(108, 20)}"/>`, 128);

    const picture = (html, height) => `<svg viewBox="0 0 ${WIDTH} ${height}" fill="none" aria-hidden="true">${html}</svg>`;

    const thumbnail = (ship) => `<svg viewBox="-52 -68 104 80" fill="none" aria-hidden="true">${art(ship)}</svg>`;

    MF.voyages = { sea, arrival, thumbnail };
})(globalThis);
