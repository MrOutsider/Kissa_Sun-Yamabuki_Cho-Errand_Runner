// Minimal 2D canvas implementation — supports just enough of the Canvas2D
// API for TextureFactory (fillRect, gradients, strokeRect, fillText blobs).
// Produces real RGBA pixels usable as three.js texture data in the software
// renderer used by tools/screenshot.mjs.
// 5x7 pixel font (each glyph: 7 rows of 5 columns) for readable sign text.
const FONT = {
  A: '.###.|#...#|#...#|#####|#...#|#...#|#...#',
  B: '####.|#...#|#...#|####.|#...#|#...#|####.',
  C: '.###.|#...#|#....|#....|#....|#...#|.###.',
  D: '####.|#...#|#...#|#...#|#...#|#...#|####.',
  E: '#####|#....|#....|####.|#....|#....|#####',
  F: '#####|#....|#....|####.|#....|#....|#....',
  G: '.###.|#...#|#....|#.###|#...#|#...#|.####',
  H: '#...#|#...#|#...#|#####|#...#|#...#|#...#',
  I: '#####|..#..|..#..|..#..|..#..|..#..|#####',
  J: '..###|...#.|...#.|...#.|...#.|#..#.|.##..',
  K: '#...#|#..#.|#.#..|##...|#.#..|#..#.|#...#',
  L: '#....|#....|#....|#....|#....|#....|#####',
  M: '#...#|##.##|#.#.#|#.#.#|#...#|#...#|#...#',
  N: '#...#|##..#|#.#.#|#..##|#...#|#...#|#...#',
  O: '.###.|#...#|#...#|#...#|#...#|#...#|.###.',
  P: '####.|#...#|#...#|####.|#....|#....|#....',
  Q: '.###.|#...#|#...#|#...#|#.#.#|#..#.|.##.#',
  R: '####.|#...#|#...#|####.|#.#..|#..#.|#...#',
  S: '.####|#....|#....|.###.|....#|....#|####.',
  T: '#####|..#..|..#..|..#..|..#..|..#..|..#..',
  U: '#...#|#...#|#...#|#...#|#...#|#...#|.###.',
  V: '#...#|#...#|#...#|#...#|#...#|.#.#.|..#..',
  W: '#...#|#...#|#...#|#.#.#|#.#.#|##.##|#...#',
  X: '#...#|#...#|.#.#.|..#..|.#.#.|#...#|#...#',
  Y: '#...#|#...#|.#.#.|..#..|..#..|..#..|..#..',
  Z: '#####|....#|...#.|..#..|.#...|#....|#####',
  0: '.###.|#...#|#..##|#.#.#|##..#|#...#|.###.',
  1: '..#..|.##..|..#..|..#..|..#..|..#..|#####',
  2: '.###.|#...#|....#|...#.|..#..|.#...|#####',
  3: '#####|...#.|..#..|...#.|....#|#...#|.###.',
  4: '...#.|..##.|.#.#.|#..#.|#####|...#.|...#.',
  5: '#####|#....|####.|....#|....#|#...#|.###.',
  6: '..##.|.#...|#....|####.|#...#|#...#|.###.',
  7: '#####|....#|...#.|..#..|.#...|.#...|.#...',
  8: '.###.|#...#|#...#|.###.|#...#|#...#|.###.',
  9: '.###.|#...#|#...#|.####|....#|...#.|.##..',
  '!': '..#..|..#..|..#..|..#..|..#..|.....|..#..',
  '-': '.....|.....|.....|#####|.....|.....|.....',
  '.': '.....|.....|.....|.....|.....|.##..|.##..',
  '/': '....#|...#.|...#.|..#..|.#...|.#...|#....',
  ':': '.....|.##..|.##..|.....|.##..|.##..|.....',
  '\u00a5': '#...#|.#.#.|..#..|.###.|..#..|.###.|..#..',
};

export function createCanvasEl() {
  const el = { _w: 1, _h: 1, data: new Uint8ClampedArray(4) };
  let ctx;

  function parseColor(str) {
    if (typeof str !== 'string') return [255, 0, 255, 255];
    str = str.trim();
    if (str[0] === '#') {
      if (str.length === 4) {
        return [parseInt(str[1] + str[1], 16), parseInt(str[2] + str[2], 16), parseInt(str[3] + str[3], 16), 255];
      }
      return [parseInt(str.slice(1, 3), 16), parseInt(str.slice(3, 5), 16), parseInt(str.slice(5, 7), 16), 255];
    }
    const m = str.match(/rgba?\(([^)]+)\)/);
    if (m) {
      const p = m[1].split(',').map((x) => parseFloat(x));
      return [p[0], p[1], p[2], p.length > 3 ? Math.round(p[3] * 255) : 255];
    }
    return [255, 0, 255, 255];
  }

  function stopsAt(stops, t) {
    if (!stops.length) return [255, 255, 255, 255];
    if (t <= stops[0][0]) return stops[0][1];
    if (t >= stops[stops.length - 1][0]) return stops[stops.length - 1][1];
    for (let i = 0; i < stops.length - 1; i++) {
      const [o0, c0] = stops[i], [o1, c1] = stops[i + 1];
      if (t >= o0 && t <= o1) {
        const f = (t - o0) / ((o1 - o0) || 1);
        return [c0[0] + (c1[0] - c0[0]) * f, c0[1] + (c1[1] - c0[1]) * f,
          c0[2] + (c1[2] - c0[2]) * f, 255];
      }
    }
    return stops[0][1];
  }

  function gradColor(g, y) {
    const t = Math.max(0, Math.min(1, (y - g.y0) / ((g.y1 - g.y0) || 1)));
    return stopsAt(g.stops, t);
  }

  // radial gradients interpolate by distance from the center pixel-wise
  function gradRadialColor(g, x, y) {
    const d = Math.hypot(x - g.cx, y - g.cy);
    const t = Math.max(0, Math.min(1, (d - g.r0) / ((g.r1 - g.r0) || 1)));
    return stopsAt(g.stops, t);
  }

  ctx = {
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    font: '10px monospace',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    canvas: el,

    fillRect(x, y, w, h) {
      x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
      const data = el.data, W = el._w, H = el._h;
      const fs = this.fillStyle;
      for (let py = Math.max(0, y); py < Math.min(H, y + h); py++) {
        let r, g, b;
        if (fs && fs.__radial) {
          // per-pixel radial falloff
          for (let px = Math.max(0, x); px < Math.min(W, x + w); px++) {
            const [rr, gg, bb, ra] = gradRadialColor(fs, px, py);
            const a = (ra / 255) * this.globalAlpha;
            const o = (py * W + px) * 4;
            data[o] = data[o] * (1 - a) + rr * a;
            data[o + 1] = data[o + 1] * (1 - a) + gg * a;
            data[o + 2] = data[o + 2] * (1 - a) + bb * a;
            data[o + 3] = Math.min(255, data[o + 3] + a * 255);
          }
          continue;
        }
        if (fs && fs.__gradient) {
          [r, g, b] = gradColor(fs, py);
        } else {
          [r, g, b] = parseColor(fs);
        }
        const a = (parseColor(fs)[3] / 255) * this.globalAlpha;
        for (let px = Math.max(0, x); px < Math.min(W, x + w); px++) {
          const o = (py * W + px) * 4;
          data[o] = data[o] * (1 - a) + r * a;
          data[o + 1] = data[o + 1] * (1 - a) + g * a;
          data[o + 2] = data[o + 2] * (1 - a) + b * a;
          data[o + 3] = Math.min(255, data[o + 3] + a * 255);
        }
      }
    },

    clearRect(x, y, w, h) {
      const data = el.data, W = el._w, H = el._h;
      for (let py = Math.max(0, y | 0); py < Math.min(H, (y + h) | 0); py++)
        for (let px = Math.max(0, x | 0); px < Math.min(W, (x + w) | 0); px++) {
          const o = (py * W + px) * 4;
          data[o] = data[o + 1] = data[o + 2] = data[o + 3] = 0;
        }
    },

    strokeRect(x, y, w, h) {
      const lw = Math.max(1, this.lineWidth || 1);
      const fs = this.strokeStyle;
      this.fillStyle = fs;
      this.fillRect(x, y, w, lw);
      this.fillRect(x, y + h - lw, w, lw);
      this.fillRect(x, y, lw, h);
      this.fillRect(x + w - lw, y, lw, h);
    },

    // paths: polygons built from moveTo/lineTo, scanline-filled on fill()
    beginPath() { this._polys = []; this._cur = null; },
    closePath() {},
    moveTo(x, y) { this._cur = [{ x, y }]; this._polys.push(this._cur); },
    lineTo(x, y) { if (this._cur) this._cur.push({ x, y }); },
    stroke() {}, arc() {}, clip() {},

    fill() {
      const polys = this._polys || [];
      const data = el.data, W = el._w, H = el._h;
      let r, g, b;
      if (this.fillStyle && this.fillStyle.__gradient) { r = g = b = null; }
      else [r, g, b] = parseColor(this.fillStyle);
      const a = (parseColor(this.fillStyle)[3] / 255) * this.globalAlpha;
      for (const poly of polys) {
        if (poly.length < 3) continue;
        let ymin = Infinity, ymax = -Infinity;
        for (const p of poly) { if (p.y < ymin) ymin = p.y; if (p.y > ymax) ymax = p.y; }
        ymin = Math.max(0, Math.floor(ymin)); ymax = Math.min(H - 1, Math.ceil(ymax));
        for (let py = ymin; py <= ymax; py++) {
          const yc = py + 0.5;
          const xs = [];
          for (let i = 0; i < poly.length; i++) {
            const p0 = poly[i], p1 = poly[(i + 1) % poly.length];
            if ((p0.y <= yc && p1.y > yc) || (p1.y <= yc && p0.y > yc)) {
              xs.push(p0.x + (yc - p0.y) / (p1.y - p0.y) * (p1.x - p0.x));
            }
          }
          xs.sort((u, v) => u - v);
          for (let k = 0; k + 1 < xs.length; k += 2) {
            const x0 = Math.max(0, Math.ceil(xs[k] - 0.5)), x1 = Math.min(W - 1, Math.floor(xs[k + 1] - 0.5));
            for (let px = x0; px <= x1; px++) {
              const o = (py * W + px) * 4;
              let rr = r, gg = g, bb = b;
              if (rr === null) { [rr, gg, bb] = gradColor(this.fillStyle, py); }
              data[o] = data[o] * (1 - a) + rr * a;
              data[o + 1] = data[o + 1] * (1 - a) + gg * a;
              data[o + 2] = data[o + 2] * (1 - a) + bb * a;
              data[o + 3] = Math.min(255, data[o + 3] + a * 255);
            }
          }
        }
      }
    },
    save() {}, restore() {}, translate() {}, rotate() {}, scale() {},

    fillText(text, x, y) {
      const sizeMatch = String(this.font).match(/(\d+)px/);
      const size = sizeMatch ? parseInt(sizeMatch[1]) : 10;
      text = String(text);
      const scale = Math.max(1, Math.round(size / 7));
      const cw = 6 * scale; // 5 cols + 1 col spacing
      const wpx = cw * text.length - scale;
      let tx = this.textAlign === 'center' ? x - wpx / 2 : x;
      let ty = this.textBaseline === 'middle' ? y - (7 * scale) / 2 : y - 7 * scale;
      for (let ci = 0; ci < text.length; ci++) {
        const ch = text[ci].toUpperCase();
        const rows = FONT[ch] ? FONT[ch].split('|') : null;
        if (rows) {
          for (let r = 0; r < 7; r++) {
            const row = rows[r] || '';
            for (let c = 0; c < 5; c++) {
              if (row[c] === '#') this.fillRect(tx + ci * cw + c * scale, ty + r * scale, scale, scale);
            }
          }
        } else if (text[ci] !== ' ') {
          // fallback: solid blob for unsupported glyphs (e.g. kanji)
          this.fillRect(tx + ci * cw, ty, 5 * scale, 7 * scale);
        }
      }
    },

    measureText(text) {
      const sizeMatch = String(this.font).match(/(\d+)px/);
      const size = sizeMatch ? parseInt(sizeMatch[1]) : 10;
      return { width: size * 0.62 * String(text).length };
    },

    createLinearGradient(x0, y0, x1, y1) {
      return {
        __gradient: true, x0, y0, x1, y1, stops: [],
        addColorStop(off, color) { this.stops.push([off, parseColor(color)]); },
      };
    },

    createRadialGradient(x0, y0, r0, x1, y1, r1) {
      return {
        __gradient: true, __radial: true, cx: x1, cy: y1, r0, r1, stops: [],
        addColorStop(off, color) { this.stops.push([off, parseColor(color)]); },
      };
    },
  };

  Object.defineProperty(el, 'width', {
    get() { return el._w; },
    set(v) { el._w = v; el.data = new Uint8ClampedArray(v * el._h * 4); },
  });
  Object.defineProperty(el, 'height', {
    get() { return el._h; },
    set(v) { el._h = v; el.data = new Uint8ClampedArray(el._w * v * 4); },
  });
  el.getContext = () => ctx;
  el.isMiniCanvas = true;
  return el;
}