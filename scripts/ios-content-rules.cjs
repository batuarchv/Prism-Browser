#!/usr/bin/env node
// Prism Shield for iPhone: turns the filter lists the Mac app ships (assets/blocker/lists) into WebKit content
// blocker rules (WKContentRuleList JSON). WebKit can't run uBlock's engine or scriptlets, so this keeps what WebKit
// can express: network blocks with their options and exceptions, and element hiding (##) for every site or a few.
// Rules WebKit's url-filter can't express (regular expressions, $redirect, $csp, $removeparam…) are left out.
// Output: one file per list chunk in ios/Prism/Rules/shield-N.json, each small enough that a bad rule only costs
// that chunk when the phone compiles them.
//
//   node scripts/ios-content-rules.cjs [outDir]
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const LISTS = path.join(ROOT, 'assets/blocker/lists');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'ios/Prism/Rules'));
const CHUNK = 12000;

const TYPE = {
  script: ['script'], image: ['image'], stylesheet: ['style-sheet'], font: ['font'], media: ['media'],
  xmlhttprequest: ['fetch'], xhr: ['fetch'], subdocument: ['document'], frame: ['document'], ping: ['ping'],
  websocket: ['websocket'], other: ['other'], popup: ['popup'], document: ['document'], doc: ['document'],
  object: ['media'], css: ['style-sheet'],
};
// Options that change nothing WebKit cares about, or that we accept as a plain block.
const HARMLESS = new Set(['important', 'match-case', 'all', 'first-party', '1p', 'third-party', '3p', 'strict1p', 'strict3p']);

const ascii = s => /^[\x20-\x7e]*$/.test(s);

function urlFilter(pattern) {
  let p = pattern;
  let prefix = '', suffix = '';
  if (p.startsWith('||')) { prefix = '^[^:]+:(//)?([^/]+\\.)?'; p = p.slice(2); }
  else if (p.startsWith('|')) { prefix = '^'; p = p.slice(1); }
  if (p.endsWith('|')) { suffix = '$'; p = p.slice(0, -1); }
  if (!p && !prefix) return null;
  let out = '';
  for (const ch of p) {
    if (ch === '*') out += '.*';
    else if (ch === '^') out += '[^a-zA-Z0-9_.%-]';
    else if ('.+?$()[]{}|\\'.includes(ch)) out += '\\' + ch;
    else out += ch;
  }
  // A trailing separator also matches the end of the address, which WebKit has no way to say; dropping it is closer.
  out = out.replace(/\[\^a-zA-Z0-9_\.%-\]$/, '');
  if (!prefix && !out.startsWith('.*')) out = out; // unanchored: WebKit matches anywhere already
  const f = prefix + out + suffix;
  return f.length > 1 && ascii(f) ? f : null;
}

function domains(list) {
  const yes = [], no = [];
  for (const d of list.split('|')) {
    if (!d) continue;
    if (d.startsWith('~')) no.push('*' + d.slice(1).toLowerCase()); else yes.push('*' + d.toLowerCase());
  }
  if ((yes.length && no.length) || ![...yes, ...no].every(d => ascii(d) && !d.includes('*', 1))) return null;
  return { yes, no };
}

function network(line) {
  const exception = line.startsWith('@@');
  let body = exception ? line.slice(2) : line;
  if (body.startsWith('/') && /\/(\$|$)/.test(body.slice(1))) return null; // regular expression
  let opts = '';
  const dollar = body.lastIndexOf('$');
  if (dollar > 0 && !body.slice(dollar).includes('/')) { opts = body.slice(dollar + 1); body = body.slice(0, dollar); }
  const filter = urlFilter(body);
  if (!filter) return null;
  const trigger = { 'url-filter': filter };
  const types = new Set(), notTypes = new Set();
  for (const raw of opts ? opts.split(',') : []) {
    const o = raw.trim().toLowerCase();
    if (!o) continue;
    if (o === 'third-party' || o === '3p' || o === 'strict3p') trigger['load-type'] = ['third-party'];
    else if (o === '~third-party' || o === 'first-party' || o === '1p' || o === 'strict1p') trigger['load-type'] = ['first-party'];
    else if (o.startsWith('domain=') || o.startsWith('from=')) {
      const d = domains(raw.split('=')[1]);
      if (!d) return null;
      if (d.yes.length) trigger['if-domain'] = d.yes;
      if (d.no.length) trigger['unless-domain'] = d.no;
    } else if (TYPE[o]) TYPE[o].forEach(t => types.add(t));
    else if (o.startsWith('~') && TYPE[o.slice(1)]) TYPE[o.slice(1)].forEach(t => notTypes.add(t));
    else if (HARMLESS.has(o)) continue;
    else return null; // $redirect, $csp, $removeparam, $header, $elemhide…: not expressible
  }
  if (notTypes.size && !types.size) {
    const all = ['document', 'image', 'style-sheet', 'script', 'font', 'media', 'popup', 'ping', 'fetch', 'websocket', 'other'];
    all.filter(t => !notTypes.has(t)).forEach(t => types.add(t));
  }
  if (types.size) trigger['resource-type'] = [...types];
  // A bare block of every page load would break whole sites; only frames and resources are blocked without a type.
  if (!exception && types.has('document') && types.size === 1 && !trigger['if-domain']) trigger['load-context'] = ['child-frame'];
  return { exception, rule: { trigger, action: { type: exception ? 'ignore-previous-rules' : 'block' } } };
}

// Selectors WebKit's content blockers can't parse, or that need uBlock's own engine.
const BAD_SELECTOR = /:-abp-|:has-text|:contains|:xpath|:upward|:remove|:style|:matches-|:min-text|:watch-attr|:others|:if|:nth-ancestor|:matches-path|:shadow|\+js\(|^\+js|^\^|:has\(|\{|\}|\\/;

function parse(text, acc) {
  for (let line of text.split(/\r?\n/)) {
    line = line.trim();
    if (!line || line.startsWith('!') || line.startsWith('[')) continue;
    const cos = line.match(/^([^#]*?)(##|#@#|#\?#|#\$#|#%#|#@\?#|#\+js)(.*)$/);
    if (cos) {
      const [, where, sep, sel] = cos;
      if (sep !== '##' && sep !== '#@#') continue;
      if (!sel || BAD_SELECTOR.test(sel) || !ascii(sel) || sel.length > 400) continue;
      if (sep === '#@#') { if (!where) acc.unhide.add(sel); continue; }
      if (!where) acc.generic.add(sel);
      else {
        const d = domains(where.replace(/,/g, '|'));
        if (!d || !d.yes.length || d.no.length) continue;
        acc.specific.push({ trigger: { 'url-filter': '.*', 'if-domain': d.yes }, action: { type: 'css-display-none', selector: sel } });
      }
      continue;
    }
    if (line.includes('##') || line.includes('#?#')) continue;
    const n = network(line);
    if (!n) continue;
    (n.exception ? acc.allow : acc.block).push(n.rule);
  }
}

function build() {
  const acc = { block: [], allow: [], generic: new Set(), unhide: new Set(), specific: [] };
  const files = fs.readdirSync(LISTS).filter(f => f.endsWith('.txt')).sort();
  for (const f of files) parse(fs.readFileSync(path.join(LISTS, f), 'utf8'), acc);
  for (const s of acc.unhide) acc.generic.delete(s);
  const dedupe = rules => [...new Map(rules.map(r => [JSON.stringify(r), r])).values()];
  const block = dedupe(acc.block), allow = dedupe(acc.allow), specific = dedupe(acc.specific);
  // Generic hiding, 60 selectors a rule (one long selector list is far faster for WebKit than many rules).
  const generic = [];
  const sels = [...acc.generic];
  for (let i = 0; i < sels.length; i += 60) generic.push({ trigger: { 'url-filter': '.*' }, action: { type: 'css-display-none', selector: sels.slice(i, i + 60).join(', ') } });

  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  const chunks = [];
  const all = [...block, ...generic, ...specific];
  for (let i = 0; i < all.length; i += CHUNK) chunks.push(all.slice(i, i + CHUNK));
  // Exceptions only reach rules in their own list, so every chunk ends with all of them.
  chunks.forEach((c, i) => fs.writeFileSync(path.join(OUT, `shield-${String(i + 1).padStart(2, '0')}.json`), JSON.stringify([...c, ...allow])));
  const summary = { lists: files, block: block.length, allow: allow.length, genericSelectors: sels.length, specific: specific.length, chunks: chunks.length };
  fs.writeFileSync(path.join(OUT, 'shield-summary.json'), JSON.stringify(summary, null, 1));
  return summary;
}

if (require.main === module) console.log(build());
module.exports = { urlFilter, network, parse, build };
