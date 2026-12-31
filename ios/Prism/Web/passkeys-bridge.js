// Between the page's passkey requests (passkeys-page.js) and Prism, in a world of its own that pages can't reach. The same
// rules as on the Mac (src/page-preload.cjs): a request needs a recent touch, and one that waits in the background is
// answered when the person goes to the sign-in field.
(() => {
  if (/(^|\.)(apple\.com|icloud\.com)$/i.test(location.hostname)) return;
  let touched = 0, waiting = null;
  const reply = (id, answer) => dispatchEvent(new CustomEvent('prism-passkey-result', {detail: id + '\n' + (answer && answer !== 'conditional' ? answer : '{"error":"NotAllowedError"}')}));
  const ask = data => webkit.messageHandlers.prismPasskeys.postMessage(JSON.stringify(data)).catch(() => null);
  for (const type of ['pointerdown', 'touchend', 'keydown']) addEventListener(type, e => { if (e.isTrusted) touched = Date.now(); }, true);
  addEventListener('prism-passkey', async e => {
    const raw = String(e.detail || ''), cut = raw.indexOf('\n'), id = raw.slice(0, cut);
    let data; try { data = JSON.parse(raw.slice(cut + 1)); } catch { return; }
    if (data.kind === 'get' && data.mediation === 'conditional') {
      const answer = await ask(data);
      if (answer === 'conditional') waiting = {id, data}; else reply(id, answer);
      return;
    }
    if (Date.now() - touched > 30000 && !navigator.userActivation?.isActive) return reply(id, null);
    reply(id, await ask(data));
  });
  addEventListener('focusin', async e => {
    const field = e.target;
    if (!waiting || !(field instanceof HTMLInputElement) || !/\bwebauthn\b/i.test(field.autocomplete) || Date.now() - touched > 2000) return;
    const {id, data} = waiting;
    waiting = null;
    const answer = await ask({...data, activate: true});
    if (answer && answer.includes('"result"')) reply(id, answer); else waiting = {id, data};
  }, true);
})();
