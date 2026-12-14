// `node register.test.js`
const assert = require('node:assert/strict');
const fs = require('node:fs');
const RPP = require('./auth.js');
const R = require('./register.js');

const msg = { type: 'rpp:register', authToken: 'a', deviceId: 'd', pushToken: 'p' };
const ask = (message, url) =>
    new Promise((resolve) => {
        if (!R.onMessage(RPP.SITE)(message, { url }, resolve)) resolve('ignored');
    });

(async () => {
    const calls = [];
    let answer = () => new Response('{"token":"new"}');
    globalThis.fetch = async (url, init) => {
        calls.push({ url, init });
        return answer();
    };

    // Only the credential page is served.
    for (const url of [undefined, 'https://evil.com/', RPP.SITE + '.evil.com/', RPP.SITE.replace('https', 'http') + '/']) {
        assert.equal(await ask(msg, url), 'ignored', String(url));
    }
    assert.equal(await ask({ type: 'other' }, RPP.SITE + '/callback'), 'ignored');
    assert.equal(calls.length, 0);

    assert.deepEqual(await ask(msg, RPP.SITE + '/callback'), { ok: true, status: 200, token: 'new' });
    assert.equal(calls[0].url, 'https://companion-rust.facepunch.com/api/push/register');
    assert.deepEqual(JSON.parse(calls[0].init.body), { AuthToken: 'a', DeviceId: 'd', PushKind: 3, PushToken: 'p' });

    answer = () => new Response('', { status: 404 });
    assert.deepEqual(await R.register(msg), { ok: false, status: 404, token: null });
    answer = () => new Response('<html>');
    assert.deepEqual(await R.register(msg), { ok: false, status: 200, token: null });
    answer = () => { throw new Error('offline'); };
    assert.deepEqual(await R.register(msg), { ok: false, status: null, token: null });
    assert.deepEqual(await R.register({ ...msg, pushToken: 1 }), { ok: false, status: null, token: null });

    // The Firefox build ships copies of the shared files.
    for (const file of ['auth.js', 'register.js', 'bridge.js']) {
        assert.equal(fs.readFileSync('firefox/' + file, 'utf8'), fs.readFileSync(file, 'utf8'), file);
    }
    assert.equal(require('./firefox/manifest.json').version, require('./manifest.json').version);
    console.log('register: ok');
})();
