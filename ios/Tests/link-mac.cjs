// A stand-in Mac for the simulator: the real sync code and stores of Prism for Mac (test/direct-mac.cjs), without its window.
// Run: node link-mac.cjs <folder>. Writes the code's address to code.txt, what came from the phone to got.txt as it
// comes, and result.txt once the phone's tab and history are here and it asked for the passwords.
const fs = require('node:fs'), path = require('node:path'), dir = path.resolve(process.argv[2]);
const {createMac} = require('../../test/direct-mac.cjs'), {addresses} = require('../../src/phone-link.cjs'), qr = require('../../src/qr.cjs');
fs.mkdirSync(dir, {recursive: true});
(async () => {
  const mac = await createMac({
    name: 'Test Mac', tabs: [{title: 'Open on the Mac', url: 'https://example.org/', space: 'personal'}],
    history: [{url: 'https://history.example/', title: 'Read on the Mac', visitedAt: Date.now() - 60000, visits: 3}],
    vault: [{origin: 'https://login.example', username: 'ada', password: 'only-a-test'}],
    // The gesture tests can take an hour, and the code has to last until the phone's turn.
    linkOptions: {codeMinutes: 120, listAddresses: () => [...addresses().slice(0, 2), '127.0.0.1']},
  });
  Object.assign(mac.lib, {bookmarks: [{id: 'm1', title: 'From the Mac', url: 'https://www.figma.com/', folder: 'Work', favorite: false}], folders: ['Work'],
    readingList: [{id: 'read-1', url: 'https://reading.example/', title: 'Later, from the Mac', at: Date.now()}]});
  const picture = await mac.board.ask('drop', {name: 'shield.jpg'}, new Uint8Array(fs.readFileSync(path.join(__dirname, '../../docs/readme/shield.jpg'))));
  await mac.board.add({kind: 'image', ref: picture.ref.id}, {board: 'work'});
  await mac.board.add({kind: 'palette', colors: ['#386f9d', '#805ba4', '#e8b04b']}, {board: 'work'});
  await mac.board.ask('board-rename', {id: 'work', name: 'Board from the Mac'});
  const svg = qr.svg; let text = ''; qr.svg = (t, o) => { text = t; return svg(t, o); };
  await mac.sync.action('integration-phone-code'); fs.writeFileSync(path.join(dir, 'code.txt'), text); console.log('waiting', text.replace(/k=[^&]+/, 'k=…'));
  setInterval(() => {
    const phone = mac.sync.remoteTabs()[0], tab = phone?.tabs.some(t => t.url.includes('example.com')), page = mac.lib.history.some(h => h.url.includes('example.com'));
    if (!phone) return;
    const got = `${phone.name}: tab ${tab ? 'yes' : 'no'}, history ${page ? 'yes' : 'no'}, passwords ${mac.asked.length ? 'asked' : 'no'}\n`;
    fs.writeFileSync(path.join(dir, 'got.txt'), got); if (tab && page && mac.asked.length) fs.writeFileSync(path.join(dir, 'result.txt'), got);
  }, 500);
})();
