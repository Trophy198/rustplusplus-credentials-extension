/**
 * Content script for the credential page: passes its registration request to
 * the background script and the answer back. firefox/bridge.js is a copy.
 */
window.addEventListener('message', function (event) {
    if (event.source !== window || event.origin !== location.origin) return;
    var request = event.data;
    if (!request || request.type !== 'rpp:register') return;

    function reply(result) {
        window.postMessage({ type: 'rpp:register-result', id: request.id, result: result }, location.origin);
    }
    var failed = { ok: false, status: null, token: null };

    try {
        chrome.runtime.sendMessage(
            {
                type: 'rpp:register',
                authToken: request.authToken,
                deviceId: request.deviceId,
                pushToken: request.pushToken,
            },
            function (result) {
                reply(chrome.runtime.lastError || !result ? failed : result);
            },
        );
    } catch (e) {
        // The extension was updated or reloaded while this page was open.
        reply(failed);
    }
});
