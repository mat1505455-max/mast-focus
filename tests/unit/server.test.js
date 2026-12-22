const test = require('node:test');
const assert = require('node:assert/strict');

const APPLE = 'https://web.push.apple.com/QOabc';
const SITE = 'https://mat1505455-max.github.io';
const load = () => import('../../server/worker.js');

async function makeKey() {
    const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    return { jwk: await crypto.subtle.exportKey('jwk', pair.privateKey), verifier: pair.publicKey };
}

function fakeStorage() {
    const data = new Map();
    return {
        data, alarmAt: null,
        async get(key) { return data.get(key); },
        async put(key, value) { data.set(key, value); },
        async setAlarm(at) { this.alarmAt = at; },
        async deleteAlarm() { this.alarmAt = null; },
        async deleteAll() { data.clear(); }
    };
}

async function setUp() {
    const { default: worker, Voyage } = await load();
    const { jwk, verifier } = await makeKey();
    const storage = fakeStorage();
    const env = { VAPID_KEY: JSON.stringify(jwk) };
    const phone = new Voyage({ storage }, env);
    env.VOYAGES = { idFromName: (name) => name, get: () => ({ fetch: (url, init) => phone.fetch(new Request(url, init)) }) };
    const post = (body, origin = SITE) => worker.fetch(new Request('https://push.test/voyage', { method: 'POST', headers: { Origin: origin }, body: JSON.stringify(body) }), env);
    return { worker, env, phone, storage, post, verifier };
}

async function withPushService(status, work) {
    const real = globalThis.fetch;
    const sent = [];
    globalThis.fetch = async (url, init) => { sent.push({ url, ...init }); return new Response(null, { status }); };
    try { await work(sent); } finally { globalThis.fetch = real; }
}

test('a voyage is remembered until its end, pushed once with a valid signature, and forgotten', async () => {
    const { post, phone, storage, verifier } = await setUp();
    const before = Date.now();
    assert.equal((await post({ endpoint: APPLE, seconds: 1500 })).status, 204);
    assert.ok(Math.abs(storage.alarmAt - before - 1500 * 1000) < 1000);

    await withPushService(201, async (sent) => {
        await phone.alarm();
        await phone.alarm();
        assert.equal(sent.length, 1);
        assert.equal(sent[0].url, APPLE);
        assert.equal(sent[0].body, undefined);
        const [, head, claims, signature] = sent[0].headers.Authorization.match(/^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=[\w-]{87}$/);
        assert.equal(JSON.parse(Buffer.from(claims, 'base64url')).aud, 'https://web.push.apple.com');
        assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, verifier, Buffer.from(signature, 'base64url'), Buffer.from(`${head}.${claims}`)));
    });
    assert.equal(storage.data.size, 0);
});

test('leaving early cancels the push', async () => {
    const { post, storage } = await setUp();
    await post({ endpoint: APPLE, seconds: 1500 });
    await post({ endpoint: APPLE, seconds: null });
    assert.equal(storage.alarmAt, null);
    assert.equal(storage.data.size, 0);
});

test('a busy push service is tried again, a phone that is gone is forgotten', async () => {
    const { post, phone, storage } = await setUp();
    await post({ endpoint: APPLE, seconds: 0 });
    await withPushService(503, () => assert.rejects(phone.alarm({ retryCount: 0 })));
    assert.equal(storage.data.size, 1);
    await withPushService(410, () => phone.alarm({ retryCount: 1 }));
    assert.equal(storage.data.size, 0);
});

test('other sites, other addresses and impossible times are refused', async () => {
    const { post, worker, env, storage } = await setUp();
    assert.equal((await post({ endpoint: APPLE, seconds: 60 }, 'https://example.com')).status, 403);
    for (const endpoint of ['https://example.com/x', 'http://web.push.apple.com/x', 'https://web.push.apple.com.example.com/x', 'https://web.push.apple.com@example.com/', 'nonsense', undefined]) {
        assert.equal((await post({ endpoint, seconds: 60 })).status, 400, endpoint);
    }
    for (const seconds of [-1, 1e6, '60', undefined]) assert.equal((await post({ endpoint: APPLE, seconds })).status, 400);
    assert.equal(storage.data.size, 0);
    const key = await (await worker.fetch(new Request('https://push.test/key'), env)).text();
    assert.equal(Buffer.from(key, 'base64url').length, 65);
});
