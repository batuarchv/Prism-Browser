// Passwords, history, Reading List, notes, boards and Spectrum with the linked Mac: the phone's side of
// src/direct-sync.cjs, which both devices run. MacDirect.swift hands over what the phone has and writes what comes back.
// The phone never takes something missing for deleted: only what the person deleted here (`gone`) is.
globalThis.PrismDirect = (() => {
  const {createLedger, ORDER} = require('direct-sync.cjs');
  let book = createLedger(), sent = {};
  // input: {kinds: {history: {values, gone: [value…] | 'all'}, …}}; only the kinds that are switched on.
  const look = input => { for (const kind of ORDER) if (input.kinds[kind]) book.look(kind, input.kinds[kind].values || [], {gone: input.kinds[kind].gone || []}); };
  const values = (input, kind) => input.kinds[kind]?.values || [];
  const answers = {
    start(saved) { book = createLedger({saved}); sent = {}; return {}; },
    // quiet: only asking whether the Mac has news. hold: pictures the Mac doesn't have yet; their tiles wait.
    ask({input, quiet, hold = []}) {
      const waiting = new Set(hold), kinds = {};
      sent = {};
      let next = false;
      if (!quiet) look(input);
      for (const kind of ORDER) {
        if (!input.kinds[kind]) continue;
        const {out, keys, full} = quiet ? {out: [], keys: []} : book.rows(kind, e => e.d, values(input, kind), {skip: (key, value) => kind === 'items' && waiting.has(value?.pic)});
        kinds[kind] = {since: book.since[kind] || 0, rows: out};
        sent[kind] = keys;
        next ||= !!full;
      }
      return {more: {epoch: book.epoch(), kinds}, next};
    },
    // What the Mac answered, against what the phone has by now. Swift writes `put` and `gone`, then calls settle.
    take({input, more}) {
      const out = {}, fresh = book.epoch() !== more.epoch;
      let next = false;
      look(input);
      if (fresh) { book.setEpoch(more.epoch); for (const kind of ORDER) { delete book.since[kind]; for (const e of book.kinds[kind].values()) e.d = 1; } next = true; }
      for (const kind of ORDER) {
        const answer = more.kinds?.[kind];
        if (!answer || !input.kinds[kind]) continue;
        for (const [key, e] of sent[kind] || []) if (book.kinds[kind].get(key) === e) delete e.d;
        const {put, gone, cleared} = book.join(kind, answer.rows);
        book.since[kind] = answer.to;
        next ||= !!answer.next;
        if (put.length || gone.length || cleared) out[kind] = {put, gone, cleared};
      }
      sent = {};
      return {changes: out, next};
    },
    settle({changes, input}) { for (const kind of ORDER) if (changes[kind] && input.kinds[kind]) book.settle(kind, changes[kind].put, values(input, kind)); return {}; },
    forget({kind}) { book.forget(kind); return {}; },
    save: () => book.save(),
  };
  return Object.fromEntries(Object.entries(answers).map(([name, run]) => [name, input => JSON.stringify(run(input ? JSON.parse(input) : undefined))]));
})();
