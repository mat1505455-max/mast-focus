// Renders the launch video (1080x1350, silent). Everything on the phone is the real app.
//   FFMPEG=path/to/ffmpeg node scripts/video.js launch/mast-focus.mp4
// Start the local server first: npm run serve
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { chromium, devices } = require('@playwright/test');

const ROOT = path.join(__dirname, '..');
const APP = 'http://localhost:4173';
const FPS = 24;
const SECONDS = 27;
const PAGES = 4;
const MINUTES = 45;
const TIED = 40; // pictures of the clock running, about a minute apart
const out = path.resolve(process.argv[2] || 'launch/mast-focus.mp4');
const shot = async (page) => `data:image/png;base64,${(await page.screenshot()).toString('base64')}`;

// One picture per step of the dial, one per turn of the rope, the clock running out, the ship and the voyages
async function phoneScreens(browser) {
    const context = await browser.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, viewport: { width: 390, height: 760 } });
    const page = await context.newPage();
    await page.clock.install();
    await page.goto(APP);
    await page.evaluate(() => {
        const sailed = [['fishing', 50], ['fishing', 90], ['dhow', 90], ['longship', 60], ['trireme', 120], ['junk', 50]];
        localStorage.setItem('mast_focus_log', JSON.stringify(sailed.map(([ship, minutes], i) =>
            ({ id: String(i), status: 'finished', minutes, ship, startedAt: 0, endedAt: 1, pulls: [] }))));
        localStorage.setItem('mast_focus_fleet', JSON.stringify({ owned: ['fishing', 'clipper'], sailing: 'clipper' }));
    });
    await page.reload();
    await page.addStyleTag({ content: '* { transition-duration: 0s !important; } :focus-visible { outline: none !important; } .hold.holding .hold-fill { transform: scaleX(var(--held)) !important; }' });
    const screens = [];
    await page.locator('.dial').focus();
    await page.keyboard.press('Home');
    for (let minutes = 5; minutes <= MINUTES; minutes += 5) {
        screens.push(await shot(page));
        if (minutes < MINUTES) await page.keyboard.press('ArrowRight');
    }
    await page.locator('#tie .hold').focus();
    await page.keyboard.down('Enter');
    for (let turns = 1; turns <= 4; turns++) {
        await page.clock.runFor(1000);
        await page.locator('.hold-fill').evaluate((el, held) => el.style.setProperty('--held', held), turns / 5);
        await page.waitForTimeout(100);
        screens.push(await shot(page));
    }
    await page.clock.runFor(1000);
    await page.locator('[data-screen="tied"]').waitFor();
    await page.keyboard.up('Enter');
    for (let i = 0; i < TIED; i++) {
        screens.push(await shot(page));
        await page.clock.runFor(61 * 1000);
    }
    const settle = () => page.evaluate(() => document.getAnimations().forEach((a) => { if (a.animationName === 'sail-in') a.finish(); }));
    await page.clock.fastForward(MINUTES * 60 * 1000);
    await page.locator('[data-screen="end"]').waitFor();
    await settle();
    screens.push(await shot(page));
    await page.locator('[data-screen="end"] [data-go="home"]').click();
    await page.locator('[data-screen="home"] [data-go="voyages"]').click();
    screens.push(await shot(page));
    await context.close();
    return screens;
}

const html = (screens, font) => `<!DOCTYPE html><style>
    @font-face { font-family: H; font-weight: 100 900; src: url(data:font/woff2;base64,${font}); }
    * { box-sizing: border-box; transition: none !important; }
    body { margin: 0; width: 1080px; height: 1350px; overflow: hidden; position: relative; background: #dcbc8a; color: #2b1d0e; font-family: H; }
    body > div { position: absolute; }
    #night { inset: 0; background: #1f2c33; }
    #sea { left: 0; top: 130px; width: 1080px; }
    .scene { width: 1080px; overflow: visible; }
    #story { inset: 900px 80px auto; text-align: center; font-size: 76px; font-weight: 500; line-height: 1.15; letter-spacing: -.02em; text-wrap: balance; }
    #title { inset: 0; color: #e9e3d7; }
    #title .mast { position: absolute; left: 70px; top: 0; height: 1350px; width: 173px; }
    #title p { position: absolute; left: 320px; margin: 0; letter-spacing: -.03em; white-space: nowrap; }
    #a, #b { font-size: 108px; font-weight: 500; } #a { top: 520px; } #b { top: 650px; color: #dcbc8a; }
    #name { top: 470px; font-size: 126px; font-weight: 600; } #slogan { top: 640px; font-size: 62px; color: #dcbc8a; } #free { top: 760px; font-size: 44px; color: #b9beb9; }
    #caption { inset: 85px 60px auto; text-align: center; font-size: 74px; font-weight: 500; line-height: 1.12; letter-spacing: -.02em; text-wrap: balance; }
    #phone { left: 270px; top: 300px; width: 540px; height: 1100px; border: 14px solid #2b2621; border-radius: 64px; overflow: hidden; background: #2b2621; }
    #phone img { position: absolute; inset: 0; width: 100%; border-radius: 50px; }
    </style><div id="sea"></div><div id="story"></div><div id="night"></div>
    <div id="title"><p id="a">Not willpower.</p><p id="b">Tactics.</p><p id="name">Mast Focus</p><p id="slogan">Not willpower. Tactics.</p><p id="free">Free. No sign-up.</p></div>
    <div id="phone">${screens.map((src) => `<img src="${src}">`).join('')}</div>
    <div id="caption"></div>`;

// Runs in the page: draws the moment t (seconds)
function draw(t) {
    const ease = (from, length) => { const x = Math.min(1, Math.max(0, (t - from) / length)); return x * x * (3 - 2 * x); };
    const between = (from, to, fade = 0.35) => ease(from, fade) - ease(to - fade, fade);
    const $ = (selector) => document.querySelector(selector);
    const opacity = (selector, value) => { $(selector).style.opacity = value; };
    const started = (times) => times.filter((time) => t >= time).length;

    // The story, once
    const STORY = [[0.3, 3.3, "Odysseus didn't trust his willpower."], [3.4, 6.6, 'He had himself tied to the mast.']];
    const line = STORY.find(([from, to]) => t >= from && t < to);
    $('#story').textContent = line ? line[2] : '';
    opacity('#story', line ? between(line[0], line[1], 0.3) : 0);
    window.MF.scene.update($('.scene'), { sirens: started([0.7, 1.5, 2.2]), ropes: started([3.7, 4.1, 4.5, 4.9, 5.3]), progress: 0.4 });
    document.getAnimations().forEach((animation) => { animation.pause(); animation.currentTime = t * 1000 + 5000; });
    opacity('#sea', 1 - ease(6.4, 0.4));

    // Dark: the title, then from the moment you are tied to the end
    opacity('#night', Math.max(between(6.4, 9.7, 0.4), ease(16.3, 0.4)));
    opacity('#title', Math.max(between(6.5, 9.6), ease(23.1, 0.4)));
    const ending = t > 15;
    opacity('#a', ending ? 0 : ease(6.8, 0.3));
    opacity('#b', ending ? 0 : ease(7.8, 0.3));
    opacity('#name', ending ? ease(23.3, 0.4) : 0);
    opacity('#slogan', ending ? ease(23.8, 0.4) : 0);
    opacity('#free', ending ? ease(24.4, 0.4) : 0);
    window.MF.mast.update($('#title .mast'), ending ? 5 : started([7.1, 7.35, 7.6, 7.85, 8.1]));

    // The phone: pictures 0-8 are the dial, 9-12 the rope, 13-52 the clock, 53 the ship, 54 the voyages
    const phone = ease(9.5, 0.6) - ease(22.5, 0.6);
    $('#phone').style.transform = `translateY(${(1 - phone) * 1150}px)`;
    const step = t < 13 ? Math.round(ease(10.4, 2) * 8) : t < 16.4 ? 8 + started([13.8, 14.4, 15, 15.6]) : t > 21 ? 54 : t > 19.4 ? 53 : 13 + Math.floor(Math.min(1, Math.max(0, (t - 16.9) / 2.2)) * 39);
    document.querySelectorAll('#phone img').forEach((img, i) => { img.style.visibility = i === step ? 'visible' : 'hidden'; });

    $('#phone').style.borderColor = t > 16.3 ? '#4d5f68' : '#2b2621';

    const CAPTIONS = [[9.8, 12.9, 'Choose how long.'], [13, 16.2, 'Hold to tie yourself up.'], [16.5, 19.3, 'Put the phone in another room.'], [19.4, 22.7, 'Every finish is a voyage.']];
    const caption = CAPTIONS.find(([from, to]) => t >= from && t < to);
    $('#caption').textContent = caption ? caption[2] : '';
    $('#caption').style.color = t > 16.3 ? '#e9e3d7' : '#2b1d0e';
    opacity('#caption', caption ? between(caption[0], caption[1], 0.3) : 0);
}

(async () => {
    const frames = fs.mkdtempSync(path.join(os.tmpdir(), 'mast-focus-video-'));
    const browser = await chromium.launch();
    const font = fs.readFileSync(path.join(ROOT, 'fonts/heebo-latin.woff2')).toString('base64');
    const content = html(await phoneScreens(browser), font);
    // For a quick look at a few moments instead of the whole video: STILLS=1,5,8 (seconds)
    const stills = process.env.STILLS ? process.env.STILLS.split(',').map(Number) : null;
    const times = stills || Array.from({ length: FPS * SECONDS }, (_, i) => i / FPS);

    await Promise.all(Array.from({ length: PAGES }, async (_, worker) => {
        const page = await browser.newPage({ viewport: { width: 1080, height: 1350 } });
        await page.setContent(content);
        for (const file of ['scripts/scene.js', 'js/mast.js']) await page.addScriptTag({ path: path.join(ROOT, file) });
        await page.evaluate(async () => {
            document.querySelector('#sea').append(window.MF.scene.create({ ropes: 0, sirens: 0, progress: 0 }));
            document.querySelector('#title').prepend(window.MF.mast.create());
            await Promise.all(['500', '600', '400'].map((weight) => document.fonts.load(`${weight} 80px H`)));
        });
        for (let i = worker; i < times.length; i += PAGES) {
            await page.evaluate(draw, times[i]);
            const file = stills ? `${out}-${times[i]}.jpg` : path.join(frames, `${String(i).padStart(5, '0')}.jpg`);
            await page.screenshot({ path: file, type: 'jpeg', quality: 95 });
        }
    }));
    await browser.close();

    if (!stills) {
        fs.mkdirSync(path.dirname(out), { recursive: true });
        const result = spawnSync(process.env.FFMPEG || 'ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(frames, '%05d.jpg'),
            '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: 'inherit' });
        if (result.status !== 0) throw new Error('ffmpeg failed. Set FFMPEG to its path.');
        console.log('wrote', out);
    }
    fs.rmSync(frames, { recursive: true });
})();
