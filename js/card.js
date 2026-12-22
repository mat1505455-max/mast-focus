// The share card: a 1080x1350 PNG drawn on the device. It holds the minutes and the number of pulls, never the sites.
(function (root) {
    const MF = root.MF = root.MF || {};
    const { t } = MF;
    const W = 1080;
    const H = 1350;

    function mastImage() {
        const { create, TURNS, VIEW } = MF.mast;
        const svg = create(TURNS);
        svg.setAttribute('height', H);
        svg.setAttribute('width', H * VIEW.width / VIEW.height);
        const freeze = document.createElementNS('http://www.w3.org/2000/svg', 'style');
        freeze.textContent = '* { transition: none !important; }';
        svg.append(freeze);
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error('mast image failed'));
            img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
        });
    }

    async function render({ minutes, pulls }) {
        const canvas = document.createElement('canvas');
        canvas.width = W;
        canvas.height = H;
        const ctx = canvas.getContext('2d');
        await document.fonts.load('300 100px Heebo').catch(() => {});

        ctx.fillStyle = '#1f2c33';
        ctx.fillRect(0, 0, W, H);
        ctx.drawImage(await mastImage(), 70, 0);

        const LEFT = 310;
        const text = (value, y, size, weight, color = '#e9e3d7') => {
            ctx.fillStyle = color;
            do {
                ctx.font = `${weight} ${size}px Heebo, system-ui, sans-serif`;
                size -= 2;
            } while (ctx.measureText(value).width > W - LEFT - 60);
            ctx.fillText(value, LEFT, y);
        };
        text(t('cardTop'), 430, 54, 400);
        text(String(minutes), 780, 400, 300);
        text(t('cardUnit', { n: minutes }), 870, 64, 400);
        text(t('cardPulls', { n: pulls }), 960, 48, 400, '#dcbc8a');
        text('Mast Focus', 1210, 52, 600);
        text(t('slogan'), 1272, 42, 400, '#b9beb9');

        return new Promise((resolve, reject) =>
            canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('no image'))), 'image/png'));
    }

    function download(blob) {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = 'mast-focus.png';
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    }

    // Opens the phone's share sheet where there is one, otherwise saves the image.
    // Returns 'shared', 'saved' or 'cancelled'.
    async function share({ minutes, pulls }) {
        const blob = await render({ minutes, pulls });
        const file = new File([blob], 'mast-focus.png', { type: 'image/png' });
        const data = { files: [file], text: `${t('shareText', { minutes: t('minutes', { n: minutes }) })} ${MF.SITE}` };
        const onTouch = root.matchMedia('(pointer: coarse)').matches;
        if (onTouch && navigator.canShare && navigator.canShare(data)) {
            try {
                await navigator.share(data);
                return 'shared';
            } catch (e) {
                if (e.name === 'AbortError') return 'cancelled';
            }
        }
        download(blob);
        return 'saved';
    }

    MF.card = { render, share };
})(globalThis);
