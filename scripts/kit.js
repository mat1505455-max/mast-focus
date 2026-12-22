// Writes the raw material of the Figma design kit from the code: node scripts/kit.js
//   design/dial-*.svg, design/mast-*.svg, design/ship-*.svg, design/voyages-7.svg   the artwork, with values written out so Figma can edit it
//   design/tokens.json                     colours, type and corners in the Design Tokens format
const fs = require('fs');
const path = require('path');
const { chromium } = require('@playwright/test');

const ROOT = path.join(__dirname, '..');
const ROLES = {
    bg: 'Background', fill: 'Surface', ink: 'Text', soft: 'Quiet text', line: 'Lines',
    'sea-back': 'Wave, back', 'sea-middle': 'Wave, middle', 'sea-front': 'Wave, front',
    rope: 'Rope and main button', 'rope-dark': 'Button filling up', 'rope-ink': 'Text on rope',
    'chip-top': 'Option, top', 'chip-bottom': 'Option, bottom', 'chip-edge': 'Option, edge', 'chip-ink': 'Text on option'
};
const TYPE = [['Timer', 50, 300], ['Heading', 28, 400], ['Button', 17, 500], ['Text', 17, 400], ['Link', 16, 500]];
const RADII = { button: 999 };
const DIALS = [[5, false], [25, false], [90, false], [24.98, true], [7.2, true]];
const MASTS = [0, 1, 2, 3, 4, 5];

// Runs in the page. Figma ignores stylesheets, CSS variables and pathLength, so every value is written out on its shape.
function buildKit({ ROLES, DIALS, MASTS }) {
    const { MF } = window;
    const colors = (night) => {
        const probe = document.createElement('div');
        probe.className = night ? 'night' : '';
        document.body.append(probe);
        const style = getComputedStyle(probe);
        return Object.fromEntries(Object.keys(ROLES).map((name) => [name, style.getPropertyValue(`--${name}`).trim()]));
    };
    const day = colors(false);
    const night = colors(true);
    let unique = 0;

    function flatten(svg) {
        svg.querySelectorAll('*').forEach((el) => {
            const style = getComputedStyle(el);
            if (/^(path|circle|rect|text)$/.test(el.tagName)) {
                if (!(el.getAttribute('fill') || '').startsWith('url')) el.setAttribute('fill', style.fill);
                if (style.stroke !== 'none') el.setAttribute('stroke', style.stroke);
                if (style.opacity !== '1') el.setAttribute('opacity', style.opacity);
            }
            if (el.tagName === 'text') {
                el.setAttribute('font-family', 'Heebo');
                el.setAttribute('font-size', parseFloat(style.fontSize));
                el.setAttribute('font-weight', style.fontWeight);
            }
        });
        svg.querySelectorAll('style').forEach((el) => el.remove());
        // Ids must stay unique once several copies share one file
        const suffix = `-${unique++}`;
        let html = svg.innerHTML.replace(/ (class|style|data-\w+)="[^"]*"/g, '');
        html = html.replace(/ id="([^"]+)"/g, ` id="$1${suffix}"`).replace(/url\(#([^)]+)\)/g, `url(#$1${suffix})`);
        return html;
    }

    function dial(minutes, isNight) {
        const box = document.createElement('div');
        box.className = isNight ? 'night' : '';
        document.body.append(box);
        const control = MF.dial.mount(box, { minutes: 25 });
        control.countDown(minutes * 60000);
        const svg = box.querySelector('svg');
        // The rope, cut to length instead of masked
        const max = MF.engine.MAX_MINUTES;
        const end = minutes / max * 2 * Math.PI;
        const rope = svg.querySelector('g[mask]');
        const ring = rope.querySelector('circle');
        const r = ring.r.baseVal.value;
        ring.outerHTML = `<path d="M120 ${120 - r}A${r} ${r} 0 ${minutes > max / 2 ? 1 : 0} 1 ${120 + r * Math.sin(end)} ${120 - r * Math.cos(end)}" stroke="#d8b27a" stroke-width="16"/>`;
        rope.querySelectorAll('path:not(:first-child)').forEach((path) => {
            const parts = path.getAttribute('d').match(/M[^M]+/g);
            path.setAttribute('d', parts.slice(0, Math.max(1, Math.floor(parts.length * minutes / max) - 1)).join(''));
        });
        rope.removeAttribute('mask');
        svg.querySelector('mask').remove();
        const water = svg.querySelector('.dial-water');
        water.setAttribute('transform', `translate(0 ${water.style.transform.match(/translateY\(([\d.]+)/)[1]})`);
        return flatten(svg);
    }

    function mast(turns, height) {
        const svg = MF.mast.create(turns);
        document.body.append(svg);
        svg.querySelectorAll('.mast-turn:not(.on)').forEach((el) => el.remove());
        svg.querySelectorAll('.mast-turn').forEach((el) => { el.style.transition = 'none'; });
        const { x, width, height: full } = MF.mast.VIEW;
        const clip = `mast-clip-${unique}`;
        return `<clipPath id="${clip}"><rect width="${width}" height="${full}"/></clipPath><g transform="scale(${height / full})"><g clip-path="url(#${clip})"><g transform="translate(${-x} 0)">${flatten(svg)}</g></g></g>`;
    }

    const file = (width, height, content) => `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" fill="none">${content}</svg>`.replace(/>\s+</g, '><');
    const sea = document.createElement('div');
    sea.innerHTML = MF.voyages.sea(['fishing', 'fishing', 'dhow', 'longship', 'trireme', 'junk', 'clipper'].map((ship, i) => ({ ship, minutes: [50, 90, 90, 60, 120, 50, 45][i] })));
    document.body.append(sea);
    return {
        day, night,
        files: {
            ...Object.fromEntries(MF.ships.SHIPS.map(({ id, art }) => [`ship-${id}`, file(104, 80, `<g transform="translate(52 68)">${art}</g>`)])),
            'voyages-7': file(280, 380, flatten(sea.querySelector('svg'))),
            ...Object.fromEntries(DIALS.map(([minutes, isNight]) => [`dial-${isNight ? 'tied' : 'free'}-${MF.engine.formatClock(minutes * 60000).replace(':', '')}`, file(240, 240, dial(minutes, isNight))])),
            ...Object.fromEntries(MASTS.map((turns) => [`mast-${turns}`, file(108, 844, mast(turns, 844))]))
        }
    };
}

(async () => {
    const browser = await chromium.launch();
    const page = await browser.newPage();
    await page.setContent('<body></body>');
    for (const file of ['engine', 'strings', 'hold', 'mast', 'dial', 'ships', 'voyages']) await page.addScriptTag({ path: path.join(ROOT, `js/${file}.js`) });
    await page.addStyleTag({ path: path.join(ROOT, 'styles.css') });
    const { day, night, files } = await page.evaluate(buildKit, { ROLES, DIALS, MASTS });
    await browser.close();

    const group = (type, entries) => ({ $type: type, ...Object.fromEntries(entries.map(([name, value]) => [name, { $value: value }])) });
    const rope = (name) => name.startsWith('rope');
    const tokens = {
        color: {
            free: group('color', Object.entries(day).filter(([name]) => !rope(name))),
            tied: group('color', Object.entries(night).filter(([name]) => !rope(name))),
            rope: group('color', Object.entries(day).filter(([name]) => rope(name)))
        },
        type: group('typography', TYPE.map(([name, size, weight]) => [name.toLowerCase(), { fontFamily: 'Heebo', fontSize: `${size}px`, fontWeight: weight }])),
        radius: group('dimension', Object.entries(RADII).map(([name, value]) => [name, `${value}px`]))
    };
    fs.mkdirSync(path.join(ROOT, 'design'), { recursive: true });
    for (const [name, svg] of Object.entries(files)) fs.writeFileSync(path.join(ROOT, `design/${name}.svg`), svg);
    fs.writeFileSync(path.join(ROOT, 'design/tokens.json'), `${JSON.stringify(tokens, null, 2)}\n`);
    console.log('wrote design/');
})();
