// Draws the icons and the link preview image from code. Run it after changing the mast or the dial: node scripts/images.js
const fs = require('fs');
const path = require('path');
const QRCode = require('qrcode');
const { chromium } = require('@playwright/test');

const ROOT = path.join(__dirname, '..');
const NIGHT = '#1f2c33';

// The real mast and rope, zoomed in on three turns.
// `pad` leaves room for maskable icons.
function icon(mast, size, { pad = 0, radius = 0.22 } = {}) {
    const box = 100 + 2 * pad;
    const picture = `<svg x="${-pad}" y="${-pad}" width="${box}" height="${box}" viewBox="${57 - box / 2} ${342 - box / 2} ${box} ${box}">${mast}</svg>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" style="display:block" width="${size}" height="${size}" viewBox="${-pad} ${-pad} ${box} ${box}" fill="none">
        <clipPath id="c"><rect x="${-pad}" y="${-pad}" width="${box}" height="${box}" rx="${100 * radius}"/></clipPath>
        <g clip-path="url(#c)"><rect x="${-pad}" y="${-pad}" width="${box}" height="${box}" fill="${NIGHT}"/>${picture}</g></svg>`;
}

const ICONS = [
    ['images/icon-192.png', 192, { pad: 8 }], ['images/icon-512.png', 512, { pad: 8 }],
    ['images/icon-maskable-512.png', 512, { pad: 18, radius: 0 }], ['images/apple-touch-icon.png', 180, { pad: 6, radius: 0 }]
];

(async () => {
    fs.mkdirSync(path.join(ROOT, 'images'), { recursive: true });
    const browser = await chromium.launch();
    const page = await browser.newPage();
    await page.addScriptTag({ path: path.join(ROOT, 'js/mast.js') });
    const mast = await page.evaluate(() => {
        const svg = window.MF.mast.create();
        svg.querySelectorAll('.mast-turn').forEach((el) => { if (!['1', '2', '3'].includes(el.dataset.turn)) el.remove(); else el.classList.add('on'); });
        return `<style>.mast-turn { transition: none !important; }</style>${svg.innerHTML}`;
    });
    for (const [file, size, options] of ICONS) {
        await page.setViewportSize({ width: size, height: size });
        await page.setContent(`<body style="margin:0">${icon(mast, size, options)}`);
        await page.screenshot({ path: path.join(ROOT, file), omitBackground: true });
    }

    const font = fs.readFileSync(path.join(ROOT, 'fonts/heebo-latin.woff2')).toString('base64');
    await page.setViewportSize({ width: 1200, height: 630 });
    await page.setContent(`<style>
        @font-face { font-family: H; font-weight: 100 900; src: url(data:font/woff2;base64,${font}); }
        body { margin: 0; height: 630px; overflow: hidden; font-family: H; }
        div.text { color: #33302b; }
        .mast { position: absolute; left: 70px; top: -165px; height: 960px; width: 123px; }
        .mast-turn { transition: none !important; }
        div.text { position: absolute; left: 250px; top: 205px; }
        b { font-size: 92px; font-weight: 600; line-height: 1; letter-spacing: -.03em; } p { font-size: 40px; margin: 26px 0 0; }
        #dial { position: absolute; right: 60px; top: 145px; width: 340px; } .dial { max-width: none !important; }
        </style><div class="text"><b>Mast Focus</b><p>Not willpower. Tactics.</p></div><div id="dial"></div>`);
    await page.addStyleTag({ path: path.join(ROOT, 'styles.css') });
    await page.addStyleTag({ content: '.mast { left: 70px; top: -165px; height: 960px; width: 123px; } body { font-family: H; }' });
    for (const file of ['engine', 'strings', 'hold', 'mast', 'dial']) await page.addScriptTag({ path: path.join(ROOT, `js/${file}.js`) });
    await page.evaluate(async () => {
        const { MF } = window;
        document.body.append(MF.mast.create(MF.mast.TURNS));
        MF.dial.mount(document.getElementById('dial'), { minutes: 25 });
        await document.fonts.ready;
    });
    await page.screenshot({ path: path.join(ROOT, 'images/og.png') });
    await browser.close();

    require('../js/strings.js');
    fs.writeFileSync(path.join(ROOT, 'images/qr.svg'), await QRCode.toString(globalThis.MF.SITE, { type: 'svg', margin: 0, color: { dark: '#33302b', light: '#0000' } }));
})();
