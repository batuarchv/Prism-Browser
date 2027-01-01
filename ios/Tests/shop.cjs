// A small site for the simulator: signs people in with passkeys, checking them as a real site does, keeps them signed in
// with a cookie, and has a checkout form. Under /in it has the shapes sign-in forms come in; bank.test is another site and
// id.prism.test a sign-in frame inside it. All three names point at this machine (the workflow writes them to /etc/hosts).
const https = require('node:https'), http = require('node:http'), fs = require('node:fs'), crypto = require('node:crypto');
const HOST = 'shop.prism.test', PORT = 8443, PLAIN = 8480, ORIGIN = `https://${HOST}:${PORT}`;
const b64 = v => Buffer.from(v, 'base64url'), sha = v => crypto.createHash('sha256').update(v).digest();

// CBOR, as much as an attestation has.
function cbor(bytes) {
  let at = 0;
  const read = () => {
    const first = bytes[at++], major = first >> 5; let n = first & 31;
    if (n === 24) n = bytes[at++]; else if (n === 25) { n = bytes.readUInt16BE(at); at += 2; } else if (n > 25) throw Error('CBOR length');
    if (major === 0) return n;
    if (major === 1) return -1 - n;
    if (major === 2 || major === 3) { const part = bytes.subarray(at, at += n); return major === 2 ? part : part.toString(); }
    if (major === 5) return new Map(Array.from({length: n}, () => [read(), read()]));
    throw Error('CBOR type ' + major);
  };
  const value = read();
  if (at !== bytes.length) throw Error('CBOR leftovers');
  return value;
}

const need = (ok, what) => { if (!ok) throw Error(what); };
function checkClient(json, type, challenge) {
  const client = JSON.parse(b64(json));
  need(client.type === type && client.challenge === challenge && client.origin === ORIGIN && client.crossOrigin === false, 'client data ' + b64(json));
}
function checkAuth(auth) { need(auth.subarray(0, 32).equals(sha(HOST)), 'site hash'); need((auth[32] & 5) === 5, 'not verified'); }

const page = (who, challenge) => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Shop</title>
<style>body{font:18px system-ui;margin:20px}button,input{font:inherit;display:block;margin:12px 0;padding:10px;width:100%;box-sizing:border-box}</style>
<p>${who ? 'Signed in as ' + who : 'Signed out'}</p><p id="say">Nothing yet</p>
<button id="make">Make a passkey</button><button id="use">Use a passkey</button>
<form><input aria-label="Card number" autocomplete="cc-number" inputmode="numeric"><input aria-label="Name on card" autocomplete="cc-name"><input aria-label="Expiry" autocomplete="cc-exp" placeholder="MM / YY"><input aria-label="Security code" autocomplete="cc-csc"></form>
<script>
const say = t => { document.getElementById('say').textContent = t; }, challenge = Uint8Array.from('${challenge}', c => c.charCodeAt(0));
const post = async (path, credential) => (await fetch(path, {method: 'POST', body: JSON.stringify(credential)})).text();
const why = e => say('Failed: ' + e.name + ', asked ' + (Object.hasOwn(navigator.credentials, 'get') ? 'Prism' : 'the system'));
document.getElementById('make').onclick = async () => { try { say(await post('/make', await navigator.credentials.create({publicKey: {challenge, rp: {name: 'Shop'}, user: {id: new Uint8Array([1, 2, 3]), name: 'ada', displayName: 'Ada'}, pubKeyCredParams: [{type: 'public-key', alg: -7}], authenticatorSelection: {residentKey: 'required', userVerification: 'required'}}}))); } catch (e) { why(e); } };
document.getElementById('use').onclick = async () => { try { say(await post('/use', await navigator.credentials.get({publicKey: {challenge, userVerification: 'required'}}))); } catch (e) { why(e); } };
document.querySelector('form').oninput = () => say('Form: ' + [...document.querySelectorAll('input')].map(i => i.value || 'empty').join(', '));
</script></html>`;

// Sign-in pages. Every one says what its fields hold as they change, and the answer says what was really sent. An email
// address is said without its second half, because the system makes a link of a whole one and cuts the line there.
const field = (label, type, extra = '') => `<input aria-label="${label}" type="${type}" ${extra}>`;
const shapes = {
  '/in': ['Plain', `<form method="post" action="/in/sent">${field('Email', 'email', 'name="email"')}${field('Password', 'password', 'name="password"')}<button>Sign in</button></form>`],
  // The name first and the password on a page of its own, as Google and Microsoft ask. The first page has a password field out of sight.
  '/in/name': ['Two steps', `<form action="/in/password">${field('Email', 'email', 'name="who" autocomplete="username"')}<input type="password" name="hidden" aria-hidden="true" tabindex="-1" style="position:absolute;opacity:0;width:1px;height:1px;padding:0"><button>Next</button></form>`],
  '/in/password': ['', `<form method="post" action="/in/sent">${field('Password', 'password', 'name="password"')}<button>Sign in</button></form>`],
  // A form to join above the one to sign in.
  '/in/join': ['Join or sign in', `<form>${field('New email', 'email')}${field('New password', 'password', 'autocomplete="new-password"')}</form><form method="post" action="/in/sent">${field('Kullanıcı adı', 'text', 'name="email"')}${field('Password', 'password', 'name="password"')}<button>Sign in</button></form>`],
  '/in/change': ['Change password', `<form method="post" action="/in/sent">${field('Email', 'email', 'name="email" autocomplete="username"')}${field('Old password', 'password', 'name="old" autocomplete="current-password"')}${field('New password', 'password', 'name="password" autocomplete="new-password"')}${field('Again', 'password', 'autocomplete="new-password"')}<button>Change password</button></form>`],
  // Another site: a form of its own, and a frame that signs in with this one.
  '/in/bank': ['', `<form>${field('Bank user', 'text', 'name="username"')}${field('Bank password', 'password')}</form><iframe title="Sign-in frame" src="https://id.prism.test:${PORT}/in/frame" style="width:100%;height:330px;border:1px solid"></iframe>`],
  '/in/frame': ['', `<form>${field('Frame email', 'email', 'name="email"')}${field('Frame password', 'password')}</form>`],
};
const links = Object.entries(shapes).filter(([, [name]]) => name).map(([path, [name]]) => `<a href="${ORIGIN}${path}">${name}</a>`).join(' ') + ` <a href="https://bank.test:${PORT}/in/bank">Bank</a> <a href="http://${HOST}:${PLAIN}/in">Not secure</a>`;
const signIn = (path, note = '') => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Sign in</title>
<style>body{font:17px system-ui;margin:16px}button,input{font:inherit;display:block;margin:8px 0;padding:8px;width:100%;box-sizing:border-box}a{display:inline-block;margin:0 10px 8px 0}</style>
${path === '/in/frame' ? '' : `<nav>${links}</nav>`}<p id="say">${note || 'Ready: ' + path}</p>${shapes[path]?.[1] || ''}
<script>document.oninput = () => { document.getElementById('say').textContent = 'Fields: ' + [...document.querySelectorAll('input')].map(i => i.value.split('@')[0] || 'empty').join(', '); };</script></html>`;
const escape = t => String(t || 'nothing').replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
async function signInPages(request, response) {
  const path = request.url.split('?')[0]; let note = '';
  if (path === '/in/sent') { let body = ''; for await (const part of request) body += part; const form = new URLSearchParams(body); note = `Sent: ${escape(form.get('email')?.split('@')[0])}, ${escape(form.get('password'))}`; }
  response.writeHead(200, {'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store'}); response.end(signIn(path, note));
}

/** sessions: cookie value → name. keys: passkeys it knows already, by id. Answers the server. */
function startShop({cert, key, sessions = new Map(), keys = new Map()}) {
  const challenge = 'a-challenge-of-the-shop', sent = Buffer.from(challenge).toString('base64url');
  const answers = {
    '/make'(c) {
      checkClient(c.response.clientDataJSON, 'webauthn.create', sent);
      const all = cbor(b64(c.response.attestationObject)), auth = all.get('authData'), length = auth.readUInt16BE(53), id = auth.subarray(55, 55 + length), cose = cbor(auth.subarray(55 + length));
      checkAuth(auth); need(auth[32] & 64, 'no key in it'); need(all.get('fmt') === 'none' && c.id === id.toString('base64url') && c.type === 'public-key', 'credential');
      need(cose.get(1) === 2 && cose.get(3) === -7 && cose.get(-1) === 1, 'kind of key');
      const jwk = {kty: 'EC', crv: 'P-256', x: cose.get(-2).toString('base64url'), y: cose.get(-3).toString('base64url')}, made = crypto.createPublicKey({key: jwk, format: 'jwk'});
      need(made.export({type: 'spki', format: 'der'}).equals(b64(c.response.publicKey)), 'the two forms of the key differ');
      keys.set(c.id, made); return ['Passkey made'];
    },
    '/use'(c) {
      checkClient(c.response.clientDataJSON, 'webauthn.get', sent);
      const auth = b64(c.response.authenticatorData); checkAuth(auth);
      need(keys.has(c.id) && crypto.verify('sha256', Buffer.concat([auth, sha(b64(c.response.clientDataJSON))]), keys.get(c.id), b64(c.response.signature)), 'signature');
      need(b64(c.response.userHandle).equals(Buffer.from([1, 2, 3])), 'user');
      const id = crypto.randomUUID(); sessions.set(id, 'ada'); return ['Passkey accepted', id];
    },
  };
  http.createServer(signInPages).listen(PLAIN);
  return https.createServer({cert, key}, async (request, response) => {
    if (/^\/in\b/.test(request.url)) return signInPages(request, response);
    const run = answers[request.url];
    if (!run) { const who = (request.headers.cookie || '').split('; ').map(c => sessions.get(c.split('=')[1])).sort((a, b) => (b?.length || 0) - (a?.length || 0))[0]; response.writeHead(200, {'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store'}); return response.end(page(who, challenge)); }
    let body = ''; for await (const part of request) body += part;
    let text, id; try { [text, id] = run(JSON.parse(body)); } catch (error) { text = 'Refused: ' + error.message; }
    console.log('shop', request.url, text);
    response.writeHead(200, {'content-type': 'text/plain', ...(id ? {'set-cookie': `session=${id}; Path=/; Max-Age=86400; Secure; HttpOnly; SameSite=Lax`} : {})}); response.end(text);
  }).listen(PORT);
}
module.exports = {startShop, HOST, PORT, ORIGIN};
