// The small part of Node that Prism's own Mac modules expect, for JavaScriptCore on iPhone (JSRuntime.swift supplies the
// __ functions). require() reads modules bundled with the app; node: modules are empty except for hashing.
globalThis.URL ??= class URL {
  constructor(value) {
    const parsed = __parseURL(String(value));
    if (!parsed) throw new TypeError('Invalid URL');
    Object.assign(this, JSON.parse(parsed));
  }
  toString() { return this.href; }
};
globalThis.setTimeout ??= (run, delay = 0) => __setTimeout(run, delay);
globalThis.clearTimeout ??= id => { if (id != null) __clearTimeout(id); };
globalThis.require = (() => {
  const loaded = {}, node = {
    crypto: {createHash: () => { let text = ''; const h = {update(part) { text += part; return h; }, digest: () => __sha256(text)}; return h; }},
  };
  return function require(path) {
    const name = String(path).replace(/^\.\//, '');
    if (name.startsWith('node:')) return node[name.slice(5)] || {};
    if (loaded[name]) return loaded[name].exports;
    const source = __source(name);
    if (source == null) throw new Error('No module ' + name);
    const module = loaded[name] = {exports: {}};
    new Function('module', 'exports', 'require', source)(module, module.exports, require);
    return module.exports;
  };
})();
