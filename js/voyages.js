// The voyages: every finished session is a ship on your sea. A longer session is a bigger ship.
(function (root) {
    const MF = root.MF = root.MF || {};

    const ROW = 3;       // ships in a row
    const MAX_ROWS = 6;  // the number above the sea counts all of them, the picture shows the latest
    const MIN_ROWS = 3;
    const WIDTH = 280;
    const HEIGHT = 380;

    // Drawn around the point where the ship meets the water
    const ship = `<path d="M0 -58V-4" stroke="#6b4626" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M-19 -52Q0 -56 19 -52Q24 -34 18 -17Q0 -12 -18 -17Q-13 -34 -19 -52Z" fill="#fbf6ea" stroke="#c79f63" stroke-width="1.4"/>
        <path d="M-15.5 -34Q3 -30 21 -34" stroke="#dcbc8a" stroke-width="3" fill="none"/>
        <path d="M-29 -11Q0 -2 28 -11Q34 -15 33 -21Q38 -10 25 4Q21 9 12 9H-14Q-24 7 -29 -11Z" fill="#8a5a33"/>
        <path d="M-27 -5Q0 4 29 -6" stroke="#c0905c" stroke-width="1.6" fill="none"/>`;

    const size = (minutes) => 0.62 + 0.48 * Math.sqrt(minutes / MF.engine.MAX_MINUTES);

    const wave = (y, shift) => `M${-60 + shift} ${y}${'q17.5 -9 35 0t35 0'.repeat(6)}V${HEIGHT}H-60Z`;

    // `lengths` holds the minutes of each finished session, oldest first
    function sea(lengths) {
        const shown = lengths.slice(-ROW * MAX_ROWS).reverse(); // the newest sails in front
        const rows = Math.max(MIN_ROWS, Math.ceil(shown.length / ROW));
        let html = '';
        for (let row = rows - 1; row >= 0; row--) {
            const depth = 1 - row * 0.1;
            const y = HEIGHT - 92 - row * 45;
            shown.slice(row * ROW, row * ROW + ROW).forEach((minutes, i) => {
                const x = WIDTH / 2 + ([0, -78, 78][i] + (row % 2 ? 16 : -6)) * depth; // the middle one first
                html += `<g transform="translate(${x.toFixed(1)} ${y + (i ? 4 : 0)}) scale(${(size(minutes) * depth).toFixed(2)})"><g class="ship" style="animation-delay:${-(row * 1.3 + i * 0.9).toFixed(1)}s">${ship}</g></g>`;
            });
            html += `<path class="sea ${['front', 'middle', 'back'][Math.min(row, 2)]}" d="${wave(y + 2, row * 23 % 60)}"/>`;
        }
        return picture(html, HEIGHT);
    }

    // One ship on a strip of water, for the moment a session is finished
    const arrival = (minutes) => picture(`<g class="sail-in"><g transform="translate(140 96) scale(${(size(minutes) * 1.25).toFixed(2)})"><g class="ship">${ship}</g></g></g>
        <path class="sea middle" d="${wave(98, 0)}"/><path class="sea front" d="${wave(108, 20)}"/>`, 128);

    const picture = (html, height) => `<svg viewBox="0 0 ${WIDTH} ${height}" fill="none" aria-hidden="true">${html}</svg>`;

    MF.voyages = { sea, arrival };
})(globalThis);
