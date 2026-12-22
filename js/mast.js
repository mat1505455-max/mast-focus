// The mast and the rope: the one picture in the product. Holding the button wraps the rope around the mast, turn by turn,
// and it unwinds as the time passes.
(function (root) {
    const MF = root.MF = root.MF || {};

    const TURNS = 5;
    const VIEW = { x: 14, width: 86, height: 672 };
    const LEFT = 30;
    const RIGHT = 84;
    let count = 0; // gradients and clips need ids that are unique on the page

    // A fixed sequence, so the wood looks the same every time
    function sequence(seed) {
        return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    }

    function wood(id) {
        const next = sequence(11);
        const grain = Array.from({ length: 16 }, () => {
            const x = LEFT + 4 + next() * (RIGHT - LEFT - 8);
            const bend = () => x + (next() - 0.5) * 6;
            return `<path d="M${x} -10C${bend()} 200 ${bend()} 380 ${bend()} 700" stroke="${next() > 0.5 ? '#6b4626' : '#d4a675'}"
                stroke-width="${1 + next() * 1.6}" opacity="${0.15 + next() * 0.25}"/>`;
        }).join('');
        return `<rect x="${LEFT}" y="-5" width="${RIGHT - LEFT}" height="690" fill="url(#${id}-wood)"/>${grain}`;
    }

    function turn(id, i) {
        const a = LEFT - 7;
        const b = RIGHT + 7;
        const y = 400 - i * 29;
        const half = 13.5;
        const at = (x) => y - (x - a) / (b - a) * 9; // each turn climbs a little
        const shape = `M${a + 6} ${at(a) - half}L${b - 6} ${at(b) - half}Q${b + 4} ${at(b)} ${b - 6} ${at(b) + half}
            L${a + 6} ${at(a) + half}Q${a - 4} ${at(a)} ${a + 6} ${at(a) - half}Z`;
        let strands = '';
        for (let x = a - 20; x < b + 16; x += 12) {
            const top = at(x) - half - 1;
            const bottom = at(x) + half + 1;
            strands += `<path d="M${x} ${bottom}C${x + 7} ${bottom - 4} ${x + 9} ${top + 5} ${x + 19} ${top}" stroke="#8a6436" stroke-width="2.6"/>
                <path d="M${x + 4} ${bottom}C${x + 11} ${bottom - 5} ${x + 13} ${top + 5} ${x + 23} ${top}" stroke="#f7e4bd" stroke-width="2" opacity=".7"/>`;
        }
        return `<g class="mast-turn" data-turn="${i}">
            <path d="${shape}" transform="translate(1.5 5)" fill="#000" opacity=".2"/>
            <clipPath id="${id}-turn${i}"><path d="${shape}"/></clipPath>
            <g clip-path="url(#${id}-turn${i})"><path d="${shape}" fill="#d8b27a"/>${strands}
                <rect x="${a - 5}" y="${y - 40}" width="${b - a + 10}" height="80" fill="url(#${id}-round)"/></g>
        </g>`;
    }

    const css = `
        .mast-turn { opacity: 0; transform: translateX(-20px); transition: opacity .3s, transform .35s cubic-bezier(.2, .8, .3, 1); }
        .mast-turn.on { opacity: 1; transform: none; }
        @media (prefers-reduced-motion: reduce) { .mast-turn { transition: none; } }`;

    function update(svg, turns) {
        svg.querySelectorAll('.mast-turn').forEach((el) => el.classList.toggle('on', Number(el.dataset.turn) < turns));
    }

    function create(turns = 0) {
        const id = `mast${count++}`;
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', `${VIEW.x} 0 ${VIEW.width} ${VIEW.height}`);
        svg.setAttribute('preserveAspectRatio', 'xMidYMid slice'); // a box of another shape crops the wood, never shows its ends
        svg.setAttribute('fill', 'none');
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('class', 'mast');
        svg.innerHTML = `<style>${css}</style><defs>
            <linearGradient id="${id}-wood"><stop offset="0" stop-color="#6e4728"/><stop offset=".35" stop-color="#b98654"/>
                <stop offset=".6" stop-color="#a87747"/><stop offset="1" stop-color="#5a3a20"/></linearGradient>
            <linearGradient id="${id}-round"><stop offset="0" stop-color="#3a2410" stop-opacity=".55"/><stop offset=".3" stop-color="#3a2410" stop-opacity="0"/>
                <stop offset=".7" stop-color="#3a2410" stop-opacity="0"/><stop offset="1" stop-color="#3a2410" stop-opacity=".6"/></linearGradient>
            </defs>${wood(id)}${Array.from({ length: TURNS }, (_, i) => turn(id, i)).join('')}`;
        update(svg, turns);
        return svg;
    }

    // How much rope is left for a session: all of it at the start, none at the end
    const turnsLeft = (progress) => Math.ceil((1 - progress) * TURNS);

    MF.mast = { create, update, turnsLeft, TURNS, VIEW };
})(globalThis);
