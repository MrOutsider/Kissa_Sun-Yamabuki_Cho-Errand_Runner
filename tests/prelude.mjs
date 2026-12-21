// --- minimal DOM/audio stubs for headless test ---
globalThis.__frames = [];
globalThis.requestAnimationFrame = (cb) => globalThis.__frames.push(cb);

const ctx2d = new Proxy({}, {
  get(t, p) {
    if (p === 'createLinearGradient' || p === 'createRadialGradient') return () => ({ addColorStop() {} });
    return (...a) => undefined;
  },
  set() { return true; },
});
const _elemsById = new Map();
globalThis.document = {
  createElement: (tag) => tag === 'canvas'
    ? { width: 0, height: 0, style: {}, getContext: () => ctx2d }
    : elemStub(),
  // like the real DOM, every id hands back the SAME element every time,
  // so tests can inspect what the UI wrote into it
  getElementById: (id) => {
    if (!_elemsById.has(id)) _elemsById.set(id, elemStub());
    return _elemsById.get(id);
  },
  querySelectorAll: () => [],
};
function elemStub() {
  const store = {};
  return new Proxy(function () {}, {
    get(t, p) {
      if (p === 'classList') return { add() {}, remove() {}, toggle() {} };
      if (p === 'style') return (store.style = store.style || {});
      if (p in store) return store[p]; // assignments stick, so tests can stub methods
      if (p === 'getContext') return () => ctx2d;
      if (p === Symbol.toPrimitive) return () => 0;
      if (p === 'addEventListener') return () => {};
      if (p === 'appendChild') return () => {};
      if (p === 'innerHTML' || p === 'textContent') return '';
      return elemStub();
    },
    set(t, p, v) { store[p] = v; return true; },
    apply() { return elemStub(); },
    construct() { return elemStub(); },
  });
}
const audioNode = () => new Proxy(function () {}, {
  get(t, p) {
    if (p === 'value') return 0;
    if (p === 'gain' || p === 'frequency' || p === 'position') return audioNode();
    if (p === 'getChannelData') return () => new Float32Array(1024);
    if (p === Symbol.toPrimitive) return () => 0;
    return audioNode();
  },
  set() { return true; },
  apply() { return audioNode(); },
  construct() { return audioNode(); },
});
// tiny localStorage stub so persistence code paths actually persist in tests
globalThis.localStorage = {
  _m: {},
  getItem(k) { return k in this._m ? this._m[k] : null; },
  setItem(k, v) { this._m[k] = String(v); },
  removeItem(k) { delete this._m[k]; },
};
globalThis.__handlers = {};
globalThis.window = {
  addEventListener: (t, cb) => { globalThis.__handlers[t] = cb; },
  AudioContext: function () { return audioNode(); },
};
globalThis.__kd = (code) => globalThis.__handlers.keydown({ code, preventDefault() {} });
globalThis.__ku = (code) => globalThis.__handlers.keyup({ code, preventDefault() {} });
