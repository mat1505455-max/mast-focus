// The ship, drawn like a black-figure Greek vase: Odysseus on the mast, a crew in noise-cancelling headphones,
// and sirens as the Greeks drew them (birds with human heads), now with phones. Only the launch video uses it.
(function (root) {
    const MF = root.MF = root.MF || {};

    const INK = '#1f2c33';
    const CLAY = '#dcbc8a';
    const CREAM = '#f8f2e6';
    const W = 800;
    const H = 500;
    const MAX_SIRENS = 5;
    const MAX_ROPES = 5;
    const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');

    // The art runs OVER px past both sides, so a box wider than the viewBox never shows an edge
    const OVER = 1600;

    // Greek key border, one unit every 40px
    const meander = (y) => `
        <path d="M${-OVER} ${y - 5}H${W + OVER}M${-OVER} ${y + 32}H${W + OVER}" stroke="${INK}" stroke-width="3"/>
        <path d="${range((W + 2 * OVER) / 40, (i) => `M${i * 40 - OVER} ${y + 26}h40m-37 0v-24h30v17h-19v-8h9`)}"
            stroke="${INK}" stroke-width="3.2" fill="none"/>`;

    // Curling wave crests on a solid sea, one period wider than needed so it can scroll
    const PERIOD = 50;
    const waves = `
        <g class="sc-waves">
            <path fill="${INK}" d="M${-OVER} 455V372${range((W + 2 * OVER) / PERIOD + 1, () =>
                'c12 -2 18 -26 34 -26c13 0 17 14 8 17c-6 2 -9 -3 -7 -6c-7 3 -4 15 15 15')}V455Z"/>
            <path stroke="${CLAY}" stroke-width="2.5" fill="none" stroke-linecap="round" d="${range((W + 2 * OVER) / PERIOD + 1, (i) =>
                `M${i * PERIOD - OVER} 392q12 -9 24 0m0 20q12 -9 24 0`)}"/>
        </g>`;

    const rower = (x) => `
        <g transform="translate(${x} 268)">
            <path d="M-15 34C-15 14 -9 8 0 8S15 14 15 34Z" fill="${INK}"/>
            <circle r="11" cy="-4" fill="${INK}"/>
            <path d="M8 -5l8 4l-8 3Z" fill="${INK}"/>
            <path d="M-10 -5A11 12 0 0 1 9 -9" stroke="${CREAM}" stroke-width="3.5" fill="none"/>
            <rect x="-6" y="-9" width="8" height="12" rx="4" fill="${CREAM}"/>
        </g>`;

    const oar = (x, i) => `
        <g class="sc-oar" style="animation-delay:${-i * 0.06}s;transform-origin:${x}px 318px">
            <path d="M${x} 316L${x - 62} 398" stroke="${CLAY}" stroke-width="10"/>
            <path d="M${x} 316L${x - 62} 398" stroke="${INK}" stroke-width="5.5" stroke-linecap="round"/>
        </g>`;

    const OARS = [300, 340, 380, 430, 470, 510];

    // Bands around the body and the mast, bottom to top
    const rope = (i) => {
        const y = 266 - i * 13;
        return `<g class="sc-rope" data-rope="${i}">
            <path d="M377 ${y + 3}Q400 ${y + 11} 423 ${y - 3}" stroke="${INK}" stroke-width="10" fill="none" stroke-linecap="round"/>
            <path d="M377 ${y + 3}Q400 ${y + 11} 423 ${y - 3}" stroke="${CREAM}" stroke-width="6" fill="none" stroke-linecap="round"/>
            <path d="M383 ${y + 8}l5 -4M393 ${y + 9}l5 -5M403 ${y + 8}l5 -5M413 ${y + 4}l4 -4" stroke="${INK}" stroke-width="1.6"/>
        </g>`;
    };

    const ship = `
        <g class="sc-ship">
            <path d="M395 60H405V300H395Z" fill="${INK}"/>
            <path d="M400 62L228 292M400 62L574 290" stroke="${INK}" stroke-width="2"/>
            <path d="M282 78H518" stroke="${INK}" stroke-width="8" stroke-linecap="round"/>
            <path d="M290 82H510C526 112 524 142 506 166Q400 146 294 166C308 138 306 110 290 82Z" fill="${CREAM}" stroke="${INK}" stroke-width="4"/>
            <path d="M334 82C348 110 348 134 338 158M378 82C386 108 386 130 382 154M422 82C432 108 432 130 424 154M466 82C480 110 480 134 470 158"
                stroke="${INK}" stroke-width="3" fill="none"/>
            ${[262, 306, 350, 452, 496, 540].map(rower).join('')}
            <g class="sc-hero">
                <path d="M380 224Q380 206 400 206T420 224L414 252L422 284H378L386 252Z" fill="${INK}"/>
                <path d="M383 282H397V304H383ZM403 282H417V304H403Z" fill="${INK}"/>
                <path d="M379 280H421" stroke="${CLAY}" stroke-width="2"/>
                <g class="sc-head">
                    <circle cx="400" cy="188" r="15" fill="${INK}"/>
                    <path d="M387 186L379 192L386 196L380 214Q396 214 404 202Z" fill="${INK}"/>
                    <path d="M386 180Q400 170 414 180" stroke="${CREAM}" stroke-width="3" fill="none"/>
                    <ellipse cx="392" cy="188" rx="4" ry="2.6" fill="${CREAM}"/>
                    <circle cx="391.5" cy="188" r="1.5" fill="${INK}"/>
                </g>
                ${range(MAX_ROPES, rope)}
            </g>
            <path fill="${INK}" d="M206 276C172 246 178 204 220 206C240 208 240 230 222 230C208 232 210 252 238 280C300 306 500 306 556 282
                C576 272 584 246 580 222C602 240 606 274 596 300L640 330L566 338C530 368 290 370 246 344C224 330 212 306 206 276Z"/>
            <path d="M236 296C310 320 500 320 574 294M240 312C310 334 500 334 580 310" stroke="${CLAY}" stroke-width="2.5" fill="none"/>
            <ellipse cx="556" cy="314" rx="17" ry="10" fill="${CREAM}"/>
            <circle cx="559" cy="314" r="6.5" fill="${INK}"/>
            <path d="M534 303Q556 292 578 301" stroke="${CREAM}" stroke-width="3" fill="none"/>
            ${OARS.map(oar).join('')}
        </g>`;

    // Drawn around its own feet at 0,0 and facing right
    const sirenShape = `
        <path d="M-6 -2V-18M8 -2V-18M-12 0H0M2 0H14" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>
        <path d="M-52 -30L-30 -44C-22 -62 8 -66 22 -52C34 -38 20 -14 0 -14C-14 -14 -22 -20 -28 -26L-54 -18Z" fill="${INK}"/>
        <path d="M-32 -34Q-10 -22 10 -40M-26 -42Q-8 -32 8 -48" stroke="${CLAY}" stroke-width="2.5" fill="none"/>
        <path d="M6 -56L12 -74H24L22 -46Z" fill="${INK}"/>
        <circle cx="17" cy="-82" r="13" fill="${INK}"/>
        <circle cx="3" cy="-90" r="8" fill="${INK}"/>
        <path d="M28 -88L36 -82L28 -79Z" fill="${INK}"/>
        <path d="M5 -86Q14 -97 28 -90" stroke="${CREAM}" stroke-width="2.5" fill="none"/>
        <circle cx="23" cy="-84" r="2.2" fill="${CREAM}"/>
        <ellipse cx="27" cy="-75" rx="3" ry="2.6" fill="${CLAY}"/>
        <path d="M20 -48L42 -56" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>
        <g transform="rotate(10 50 -66)">
            <rect x="40" y="-86" width="21" height="36" rx="4" fill="${CREAM}" stroke="${INK}" stroke-width="3.5"/>
            <path d="M50.5 -61C41 -68 45 -76 50.5 -71C56 -76 60 -68 50.5 -61Z" fill="${INK}"/>
        </g>`;

    const PERCHES = [[62, 292, 0.95], [138, 330, 0.72], [22, 238, 0.62], [306, 75, 0.33], [184, 357, 0.4]];

    const siren = ([x, y, scale], i) => `
        <g transform="translate(${x} ${y}) scale(${scale})"><g class="sc-siren" data-siren="${i}">
            ${sirenShape}
            <g class="sc-note" style="animation-delay:${-i * 0.7}s">
                <path d="M76 -92V-114L90 -118V-97" stroke="${INK}" stroke-width="3" fill="none"/>
                <ellipse cx="72" cy="-91" rx="5.5" ry="4" fill="${INK}"/><ellipse cx="86" cy="-96" rx="5.5" ry="4" fill="${INK}"/>
            </g>
        </g></g>`;

    const rocks = `<path fill="${INK}" d="M${-OVER} 400V262L-60 250L-10 242L22 236L44 252L52 290L88 292L96 250L126 248L138 262L132 326L166 330L172 356L202 358L216 400Z"/>
        <path d="M14 260L26 300M66 306L78 350M112 268L118 310M148 344L156 366" stroke="${CLAY}" stroke-width="2.5"/>`;

    // Ithaca: a hill with a house and an olive tree. It moves in from the right as the voyage goes on.
    const island = `
        <g class="sc-island">
            <path fill="${INK}" d="M600 400C628 352 654 340 690 318C716 298 750 296 780 308L${W + OVER} 350V400Z"/>
            <path fill="${INK}" d="M728 302V262L756 240L784 262V306Z"/>
            <path d="M722 264L756 238L790 264" stroke="${CREAM}" stroke-width="4" fill="none"/>
            <rect x="749" y="276" width="14" height="24" fill="${CREAM}"/>
            <path d="M688 322C692 300 684 292 690 272" stroke="${INK}" stroke-width="7" fill="none"/>
            <path fill="${INK}" d="M690 280C662 284 654 262 672 254C670 236 696 230 702 244C722 240 728 262 712 268C712 280 698 284 690 280Z"/>
            <path d="M672 262q6 -8 12 -2M692 252q8 -6 12 2M690 270q8 -6 12 0" stroke="${CLAY}" stroke-width="2.5" fill="none"/>
        </g>`;

    const css = `
        .sc-waves { animation: sc-waves 5s linear infinite; }
        .sc-ship { animation: sc-bob 5s ease-in-out infinite; transform-origin: 400px 340px; }
        .sc-oar { animation: sc-row 2.8s ease-in-out infinite; }
        .sc-note { animation: sc-note 2.6s ease-in-out infinite; }
        .sc-rope { opacity: 0; transition: opacity .25s; }
        .sc-rope.on { opacity: 1; }
        .sc-siren { opacity: 0; transform: translateY(26px); transition: opacity .4s, transform .5s; }
        .sc-siren.on { opacity: 1; transform: none; }
        .sc-island { transition: transform 1s linear; }
        @keyframes sc-waves { to { transform: translateX(-${PERIOD}px); } }
        @keyframes sc-bob { 0%, 100% { transform: rotate(-1.2deg) translateY(2px); } 50% { transform: rotate(1.2deg) translateY(-4px); } }
        @keyframes sc-row { 0%, 100% { transform: rotate(-9deg); } 50% { transform: rotate(12deg); } }
        @keyframes sc-note { 0%, 100% { transform: translate(0, 4px); } 50% { transform: translate(5px, -7px); } }
        @media (prefers-reduced-motion: reduce) {
            .sc-waves, .sc-ship, .sc-oar, .sc-note { animation: none; }
            .sc-siren, .sc-rope, .sc-island { transition: none; }
        }`;

    // state: { ropes: 0-5, sirens: count, progress: 0-1 }
    function update(svg, { ropes, sirens, progress }) {
        svg.querySelectorAll('.sc-rope').forEach((el) => el.classList.toggle('on', Number(el.dataset.rope) < ropes));
        svg.querySelectorAll('.sc-siren').forEach((el) => el.classList.toggle('on', Number(el.dataset.siren) < sirens));
        svg.querySelector('.sc-island').style.transform = `translateX(${Math.round((1 - progress) * 150)}px)`;
    }

    function create(state) {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
        svg.setAttribute('fill', 'none');
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('class', 'scene');
        svg.innerHTML = `<style>${css}</style>${meander(10)}${rocks}${PERCHES.map(siren).join('')}${island}${ship}${waves}
            <path d="M${-OVER} 455H${W + OVER}V500H${-OVER}Z" fill="${CLAY}"/>${meander(464)}`;
        update(svg, state);
        return svg;
    }

    MF.scene = { create, update, INK, CLAY, CREAM, W, H, MAX_ROPES, MAX_SIRENS };
})(globalThis);
