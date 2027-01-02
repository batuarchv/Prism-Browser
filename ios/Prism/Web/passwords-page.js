// The page side of saved passwords, in an isolated world of every frame (Model/Passwords.swift). It says when the person is
// in a field that asks who they are, puts the login they pick into that form, and says what a sign-in was sent with.
// Nothing is filled before the person picks a login, hidden fields never get anything, and nothing is submitted.
(() => {
  if (window.__prismPw) return;
  window.__prismPw = 1;
  const post = m => { try { webkit.messageHandlers.prismPasswords.postMessage(m); } catch {} };
  const shown = e => {
    if (!e.getClientRects().length) return false;
    const r = e.getBoundingClientRect(), s = getComputedStyle(e);
    return r.width >= 8 && r.height >= 8 && s.visibility !== 'hidden' && Number(s.opacity) >= 0.1;
  };
  const auto = e => String(e.getAttribute('autocomplete') || '').toLowerCase().trim().split(/\s+/);
  const words = e => [e.name, e.id, e.placeholder, e.getAttribute('aria-label'), ...[...(e.labels || [])].map(l => l.textContent)].join(' ');
  const text = e => e instanceof HTMLInputElement && ['text', 'email', 'tel'].includes(e.type);
  const isNew = e => auto(e).includes('new-password'), isCode = e => auto(e).includes('one-time-code') || /(otp|cvv|cvc|security.?code)/i.test(e.name + ' ' + e.id);
  // The field's form, or the page (or the part of it with its own tree) when it has none.
  const scopeOf = e => e.closest('form') || e.getRootNode();
  const passwordsIn = scope => [...scope.querySelectorAll('input[type=password]')].filter(shown);
  const before = (a, b) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
  const named = e => { const a = auto(e); return a.includes('username') || a.includes('email') || e.type === 'email'; };
  // The same words as the Mac's (userField in src/page-preload.cjs).
  const userField = e => {
    if (!text(e)) return false;
    if (named(e)) return true;
    if (/^(cc-|one-time-code|new-password|tel|street|address|postal)/.test(auto(e).at(-1))) return false;
    const w = words(e);
    if (/(search|query|otp|code|verif|captcha|coupon|promo)/i.test(w) || e.getAttribute('role') === 'searchbox') return false;
    return /(user|login|log.?in|sign.?in|account|e-?mail|identifier|kullan[ıi]c[ıi]|e-?posta|usuario|correo|utilisateur|identifiant|courriel|benutzer|anmelde|utente|логін|логин|пошт|почт|користувач|пользовател)/i.test(w) || !!e.form?.querySelector('input[type=password]');
  };
  // The name that goes with a password: the field before it that says so, else the nearest one before it.
  const userOf = (password, scope, usable = shown) => {
    const all = [...scope.querySelectorAll('input')].filter(e => text(e) && usable(e) && before(e, password) && !/search|query|otp|code/i.test(words(e)));
    return all.filter(named).pop() || all.pop() || null;
  };

  // What the person sent, as the form was at that moment.
  const sent = scope => {
    const all = passwordsIn(scope).filter(e => !isCode(e)), full = all.filter(e => e.value);
    if (!all.length) {
      // Only the name, and the password on the next step.
      const names = [...scope.querySelectorAll('input')].filter(e => text(e) && shown(e) && named(e) && e.value);
      if (names.length === 1) post({kind: 'username', username: names[0].value.slice(0, 320)});
      return;
    }
    if (!full.length) return;
    // A new password is the one marked so, or the one typed twice; alone it is simply the password.
    const twice = full.find((e, i) => full.slice(i + 1).some(o => o.value === e.value));
    const password = full.find(isNew) || twice || full[0];
    // A page for the second step often keeps the name in a field out of sight.
    const user = userOf(full[0], scope, e => shown(e) && !!e.value) || [...scope.querySelectorAll('input[autocomplete~=username],input[type=email]')].find(e => e.value);
    post({kind: 'submit', username: user?.value || '', password: password.value});
  };
  const asks = scope => !!scope.querySelector('input[type=password],input[autocomplete~=username],input[autocomplete~=email],input[type=email]');
  const goes = /sign|log|continue|next|submit|join|create|register|update|change|save|giri[sş]|devam|ileri|oturum|kay[ıi]t|kaydol|kaydet|üye|oluştur|güncelle|değiştir|connex|entrar|iniciar|weiter|anmeld|увійти|далі/i;
  addEventListener('submit', e => { const form = e.composedPath()[0]; if (form instanceof HTMLFormElement) sent(form); }, true);
  addEventListener('keydown', e => { const t = e.composedPath()[0]; if (e.key === 'Enter' && (t?.type === 'password' || text(t)) && asks(scopeOf(t))) sent(scopeOf(t)); }, true);
  addEventListener('click', e => {
    const button = e.composedPath().find(n => n instanceof HTMLElement && n.matches('button,input[type=submit],input[type=button],[role=button]'));
    if (!button || button.type === 'reset') return;
    // "Show password" and the like send nothing: a button counts when it submits its form or reads like going on.
    const form = button.closest('form');
    if (!(form && button.type === 'submit') && !goes.test((button.textContent || button.value || button.getAttribute('aria-label') || '').trim())) return;
    const scope = scopeOf(button);
    if (asks(scope)) sent(scope);
  }, true);

  let last = null;
  addEventListener('focusin', e => {
    const t = e.composedPath()[0];
    if (!(t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement)) return;
    const login = t.type === 'password' ? !isNew(t) && !isCode(t) : userField(t);
    last = login ? t : null;
    post({kind: login ? 'focus' : 'leave'});
  }, true);

  const set = (e, v) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, v);
    for (const type of ['input', 'change']) e.dispatchEvent(new Event(type, {bubbles: true, composed: true}));
  };
  // Into the form of the field the person is in, on the site Prism picked the login for.
  window.__prismFill = (username, password, host) => {
    if (location.protocol !== 'https:' || location.hostname.toLowerCase() !== host || !last?.isConnected) return;
    const field = last, scope = scopeOf(field), can = e => !e.disabled && !e.readOnly && shown(e);
    const box = field.type === 'password' ? field : passwordsIn(scope).find(e => can(e) && !isNew(e) && !isCode(e) && before(field, e));
    const user = field.type === 'password' ? userOf(field, scope, can) : field;
    if (user && username) set(user, username);
    if (box && can(box)) set(box, password);
  };
})();
