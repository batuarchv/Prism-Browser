// A stand-in Mac for the simulator: the real sync code of Prism for Mac (src/integrations.cjs), without its window.
// Run: node link-mac.cjs <folder>. Writes the code's address to code.txt, and result.txt once the phone's tab is here.
const fs = require('node:fs'), path = require('node:path'), dir = path.resolve(process.argv[2]);
const {createIntegrations} = require('../../src/integrations.cjs'), {addresses} = require('../../src/phone-link.cjs'), qr = require('../../src/qr.cjs');
const lib = {bookmarks: [{id: 'm1', title: 'From the Mac', url: 'https://www.figma.com/', folder: 'Work', favorite: false}], folders: ['Work']};
fs.mkdirSync(path.join(dir, 'data'), {recursive: true});
const mac = createIntegrations({
  app: {}, userData: path.join(dir, 'data'), settings: () => ({}), readLibrary: () => structuredClone(lib), writeLibrary: next => Object.assign(lib, next), platform: 'darwin',
  tabs: () => [{title: 'Open on the Mac', url: 'https://example.org/', space: 'personal'}], signing: {current: () => ({signed: false}), check: async () => {}}, syncRoot: path.join(dir, 'Drive', 'Prism', 'Sync'),
  // The gesture tests can take an hour, and the code has to last until the phone's turn.
  name: async () => 'Test Mac', linkOptions: {codeMinutes: 120, listAddresses: () => [...addresses().slice(0, 2), '127.0.0.1']},
});
(async () => {
  await mac.start();
  const svg = qr.svg; let text = ''; qr.svg = (t, o) => { text = t; return svg(t, o); };
  await mac.action('integration-phone-code'); fs.writeFileSync(path.join(dir, 'code.txt'), text); console.log('waiting', text.replace(/k=[^&]+/, 'k=…'));
  setInterval(() => {
    const phone = mac.remoteTabs()[0]; if (!phone?.tabs.some(t => t.url.includes('example.com'))) return;
    fs.writeFileSync(path.join(dir, 'result.txt'), `${phone.name}: ${phone.tabs.map(t => t.url).join(' ')}\n`);
  }, 500);
})();
