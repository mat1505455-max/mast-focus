// Tells a phone that its voyage has ended. A website can't wake itself up, so this waits instead.
// It knows two things: the address the browser gave for notifications, and when to knock. The push is empty: the words
// are already on the phone. Both are deleted once the notification is sent or the voyage is cancelled.

const SITE = 'https://mat1505455-max.github.io';
const MAX_SECONDS = 2 * 60 * 60 + 60;
// Only the real push services, so this can't be used to call other addresses
const SERVICES = [/^web\.push\.apple\.com$/, /^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/];

const base64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromBase64url = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const encode = (value) => new TextEncoder().encode(value);

function isPushAddress(value) {
    try {
        const url = new URL(value);
        return value.length < 2000 && url.protocol === 'https:' && !url.port && !url.username && SERVICES.some((service) => service.test(url.hostname));
    } catch (e) { return false; }
}

// The public half of the key, in the form browsers ask for
function publicKey(jwk) {
    return base64url([4, ...fromBase64url(jwk.x), ...fromBase64url(jwk.y)]);
}

// Proves to the push service who is sending (VAPID, RFC 8292)
async function authorization(endpoint, jwk, now) {
    const part = (value) => base64url(encode(JSON.stringify(value)));
    const { origin } = new URL(endpoint);
    const unsigned = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud: origin, exp: Math.floor(now / 1000) + 12 * 60 * 60, sub: `${SITE}/mast-focus/` })}`;
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
    const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, encode(unsigned));
    return `vapid t=${unsigned}.${base64url(signature)}, k=${publicKey(jwk)}`;
}

// One per phone: it holds the address until the time comes
export class Voyage {
    constructor(state, env) {
        this.storage = state.storage;
        this.env = env;
    }

    async fetch(request) {
        const { endpoint, seconds } = await request.json();
        if (seconds === null) await this.forget();
        else {
            await this.storage.put('endpoint', endpoint);
            await this.storage.setAlarm(Date.now() + seconds * 1000);
        }
        return new Response(null, { status: 204 });
    }

    async alarm({ retryCount = 0 } = {}) {
        const endpoint = await this.storage.get('endpoint');
        if (!endpoint) return;
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: { Authorization: await authorization(endpoint, JSON.parse(this.env.VAPID_KEY), Date.now()), TTL: '3600', Urgency: 'high' }
        });
        const tryAgain = response.status === 429 || response.status >= 500;
        if (tryAgain && retryCount < 5) throw new Error(`push service: ${response.status}`); // Cloudflare runs the alarm again
        if (!response.ok) console.error(`push service: ${response.status}`);
        await this.forget();
    }

    async forget() {
        await this.storage.deleteAlarm();
        await this.storage.deleteAll();
    }
}

export default {
    async fetch(request, env) {
        const headers = { 'Access-Control-Allow-Origin': SITE, 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' };
        const reply = (status, body = null) => new Response(body, { status, headers });
        const { pathname } = new URL(request.url);
        if (request.method === 'OPTIONS') return reply(204);
        if (request.method === 'GET' && pathname === '/key') return reply(200, publicKey(JSON.parse(env.VAPID_KEY)));
        if (request.method !== 'POST' || pathname !== '/voyage') return reply(404);
        if (request.headers.get('Origin') !== SITE) return reply(403);

        // { endpoint, seconds }: knock in so many seconds, or never mind when seconds is null
        const { endpoint, seconds } = await request.json().catch(() => ({})) || {};
        if (typeof endpoint !== 'string' || !isPushAddress(endpoint)) return reply(400);
        if (seconds !== null && !(typeof seconds === 'number' && seconds >= 0 && seconds <= MAX_SECONDS)) return reply(400);
        const phone = env.VOYAGES.get(env.VOYAGES.idFromName(endpoint));
        await phone.fetch('https://voyage/', { method: 'POST', body: JSON.stringify({ endpoint, seconds }) });
        return reply(204);
    }
};
