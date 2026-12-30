// Spectrum and focus on iPhone: the Mac app's src/spectrum.cjs and src/focus.cjs, unchanged, with the phone's storage
// and events around them. Swift calls PrismDay and gets JSON back.
globalThis.PrismDay = (() => {
  const {createSpectrum} = require('spectrum.cjs'), {createFocus, parseAsk} = require('focus.cjs');
  const read = name => { try { return JSON.parse(__load(name) || 'null'); } catch { return null; } };
  const write = (name, value) => __save(name, JSON.stringify(value ?? null));
  let makingSpaces = new Set(), names = {}, day = null, generation = 0;
  const focus = createFocus({
    load: () => read('focus.json'), save: value => write('focus.json', value),
    onChange: () => { day?.recheck(); __event('change', ''); },
    onEnd: result => __event('focus-end', JSON.stringify(result)),
  });
  function start(empty) {
    const mine = ++generation;
    day = createSpectrum({
      load: () => empty ? null : read('day.json'),
      save: value => { if (mine === generation) write('day.json', value); },
      spaceName: id => names[id] || id,
      making: (host, space) => focus.making(host, {spaceMaking: makingSpaces.has(space)}),
    });
  }
  start(false);
  const json = JSON.stringify;
  return {
    presence: (url, space, title) => day.presence(url, space, title),
    window: (on, url, space, title) => day.focus(on, url, space, title),
    moment: tabs => day.moment(JSON.parse(tabs)),
    view: (space, openHosts) => json(day.view({space, openHosts: JSON.parse(openHosts)})),
    at: (time, space) => json(day.at(time, space)),
    making: spaces => { makingSpaces = new Set(JSON.parse(spaces)); day.recheck(); },
    names: value => { names = JSON.parse(value); },
    // For the linked Mac (MacDirect.swift): this phone's day, and the Mac's laid over it.
    records: device => json([day.own(device), ...Object.entries(day.others()).map(([device, o]) => ({device, ...o}))].map(json)),
    setOther: (device, record) => day.setOther(device, JSON.parse(record)),
    forgetOthers: () => { for (const device of Object.keys(day.others())) day.setOther(device, null); },
    startFocus: (minutes, host, space) => { focus.start(minutes, {host, space}); },
    extendFocus: minutes => { focus.extend(minutes); },
    stopFocus: () => json(focus.stop()),
    focus: () => json(focus.snapshot()),
    ask: text => json(parseAsk(text)),
    flush: () => day.flush(),
    clear: () => { start(true); write('day.json', null); },
  };
})();
