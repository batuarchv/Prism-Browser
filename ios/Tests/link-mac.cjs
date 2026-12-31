// A stand-in Mac for the simulator: the real sync code and stores of Prism for Mac (test/direct-mac.cjs), without its window.
// Run: node link-mac.cjs <folder>. Writes the code's address to code.txt, what came from the phone to got.txt as it
// comes, and result.txt once the phone's tab and history are here, it asked for the secrets, and a site it signed in to
// with the Mac's passkey is signed in here too. With a certificate in <folder>/certs it also runs that site (shop.cjs).
const fs = require('node:fs'), crypto = require('node:crypto'), path = require('node:path'), dir = path.resolve(process.argv[2]);
const {createMac} = require('../../test/direct-mac.cjs'), {addresses} = require('../../src/phone-link.cjs'), qr = require('../../src/qr.cjs'), {startShop, HOST, ORIGIN} = require('./shop.cjs');
fs.mkdirSync(dir, {recursive: true});
(async () => {
  const pair = crypto.generateKeyPairSync('ec', {namedCurve: 'P-256'}), id = crypto.randomBytes(16), certs = path.join(dir, 'certs');
  if (fs.existsSync(certs)) startShop({cert: fs.readFileSync(path.join(certs, 'shop.pem')), key: fs.readFileSync(path.join(certs, 'shop.key')), sessions: new Map([['of-the-mac', 'Ada of the Mac']]), keys: new Map([[id.toString('base64url'), pair.publicKey]])});
  const mac = await createMac({
    name: 'Test Mac', tabs: [{title: 'Open on the Mac', url: 'https://example.org/', space: 'personal'}],
    history: [{url: 'https://history.example/', title: 'Read on the Mac', visitedAt: Date.now() - 60000, visits: 3}, {url: ORIGIN + '/', title: 'Shop', visitedAt: Date.now() - 50000, visits: 1}],
    vault: [{origin: 'https://login.example', username: 'ada', password: 'only-a-test'}],
    cards: [{id: 'c1', number: '5555555555554444', name: 'Ada of the Mac', month: 4, year: 2031, addedAt: 1}],
    passkeys: [{credentialId: id.toString('base64'), rpId: HOST, privateKey: pair.privateKey.export({type: 'pkcs8', format: 'der'}).toString('base64'), userHandle: Buffer.from([1, 2, 3]).toString('base64'), userName: 'ada-mac', userDisplayName: 'Ada', signCount: 0, created: new Date().toISOString()}],
    profiles: [{id: 'p-studio', name: 'Studio sign-ins'}],
    // The gesture tests can take an hour, and the code has to last until the phone's turn.
    linkOptions: {codeMinutes: 120, listAddresses: () => [...addresses().slice(0, 2), '127.0.0.1']},
  });
  Object.assign(mac.lib, {bookmarks: [{id: 'm1', title: 'From the Mac', url: 'https://www.figma.com/', folder: 'Work', favorite: false}], folders: ['Work'],
    readingList: [{id: 'read-1', url: 'https://reading.example/', title: 'Later, from the Mac', at: Date.now()}]});
  mac.spaces.splice(2, 0, {id: 's-studio', name: 'Studio', icon: 'palette', color: '#805ba4', profile: 'p-studio'});
  mac.jars[''] = [{name: 'mac_session', value: 'of-the-mac', domain: HOST, hostOnly: true, path: '/', secure: true, httpOnly: true, sameSite: 'lax', expirationDate: Date.now() / 1000 + 86400}];
  const picture = await mac.board.ask('drop', {name: 'shield.jpg'}, new Uint8Array(fs.readFileSync(path.join(__dirname, '../../docs/readme/shield.jpg'))));
  await mac.board.add({kind: 'image', ref: picture.ref.id}, {board: 'work'});
  await mac.board.add({kind: 'palette', colors: ['#386f9d', '#805ba4', '#e8b04b']}, {board: 'work'});
  await mac.board.ask('board-rename', {id: 'work', name: 'Board from the Mac'});
  const svg = qr.svg; let text = ''; qr.svg = (t, o) => { text = t; return svg(t, o); };
  await mac.sync.action('integration-phone-code'); fs.writeFileSync(path.join(dir, 'code.txt'), text); console.log('waiting', text.replace(/k=[^&]+/, 'k=…'));
  setInterval(() => {
    const phone = mac.sync.remoteTabs()[0], tab = phone?.tabs.some(t => t.url.includes('example.com')), page = mac.lib.history.some(h => h.url.includes('example.com')), signedIn = mac.jars[''].some(c => c.name === 'session' && c.httpOnly);
    if (!phone) return;
    const got = `${phone.name}: tab ${tab ? 'yes' : 'no'}, history ${page ? 'yes' : 'no'}, passwords ${mac.asked.length ? 'asked' : 'no'}, sign-in ${signedIn ? 'yes' : 'no'}\n`;
    fs.writeFileSync(path.join(dir, 'got.txt'), got); if (tab && page && mac.asked.length && signedIn) fs.writeFileSync(path.join(dir, 'result.txt'), got);
  }, 500);
})();
