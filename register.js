/**
 * Registers a push token with Facepunch's Rust+ companion API from the user's
 * own browser.
 *
 * Since December 2026 Facepunch answers server-side requests (tested: Netlify
 * Functions and Edge Functions) with changing 4xx codes and no reason, while
 * the same request from a home connection works. The credential page therefore
 * prepares the push token and asks the extension to send this one request.
 *
 * Only the credential page may ask, only this URL is called, and the tokens
 * are neither stored nor logged. firefox/register.js is a copy of this file.
 */
var RPPRegister = (function () {
    var REGISTER_URL = 'https://companion-rust.facepunch.com/api/push/register';
    var TIMEOUT_MS = 15000;

    function isText(value) {
        return typeof value === 'string' && value.length > 0 && value.length <= 4096;
    }

    /** True when the message was sent by the credential page itself. */
    function isFromSite(sender, site) {
        try {
            return new URL(sender.url).origin === site;
        } catch (e) {
            return false;
        }
    }

    /** Resolves to { ok, status, token }. status is null when Facepunch did not answer. */
    async function register(message) {
        if (!isText(message.authToken) || !isText(message.deviceId) || !isText(message.pushToken)) {
            return { ok: false, status: null, token: null };
        }
        var controller = new AbortController();
        var timer = setTimeout(function () {
            controller.abort();
        }, TIMEOUT_MS);
        var status = null;
        try {
            var response = await fetch(REGISTER_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'omit',
                body: JSON.stringify({
                    AuthToken: message.authToken,
                    DeviceId: message.deviceId,
                    PushKind: 3,
                    PushToken: message.pushToken,
                }),
                signal: controller.signal,
            });
            status = response.status;
            var data = response.ok ? await response.json() : null;
            var token = data && isText(data.token) ? data.token : null;
            return { ok: token !== null, status: status, token: token };
        } catch (e) {
            return { ok: false, status: status, token: null };
        } finally {
            clearTimeout(timer);
        }
    }

    /** runtime.onMessage listener; returns true to keep the reply channel open. */
    function onMessage(site) {
        return function (message, sender, sendResponse) {
            if (!message || message.type !== 'rpp:register' || !isFromSite(sender, site)) return false;
            register(message).then(sendResponse);
            return true;
        };
    }

    return { REGISTER_URL: REGISTER_URL, register: register, onMessage: onMessage };
})();

if (typeof module !== 'undefined') module.exports = RPPRegister;
