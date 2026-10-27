/**
 * Generates the PWA icons as raw PNGs (no image libraries needed).
 * A painted birthday cake with one candle, on the game's terracotta.
 */
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = resolve(root, "public");
mkdirSync(outDir, { recursive: true });

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePng(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([sig, chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

/** Tiny software rasteriser at 3x for smooth edges. */
const SS = 3;

function makeCanvas(size) {
  const w = size * SS;
  const data = new Uint8ClampedArray(w * w * 4);
  const set = (x, y, r, g, b, a = 255) => {
    if (x < 0 || y < 0 || x >= w || y >= w) return;
    const i = (y * w + x) * 4;
    const na = a / 255;
    data[i] = data[i] * (1 - na) + r * na;
    data[i + 1] = data[i + 1] * (1 - na) + g * na;
    data[i + 2] = data[i + 2] * (1 - na) + b * na;
    data[i + 3] = Math.max(data[i + 3], a);
  };
  const rect = (x, y, rw, rh, r, g, b, a = 255) => {
    for (let yy = Math.floor(y * SS); yy < Math.ceil((y + rh) * SS); yy++)
      for (let xx = Math.floor(x * SS); xx < Math.ceil((x + rw) * SS); xx++) set(xx, yy, r, g, b, a);
  };
  const disc = (cx, cy, rad, r, g, b, a = 255) => {
    const R = rad * SS;
    for (let yy = Math.floor(cy * SS - R); yy <= Math.ceil(cy * SS + R); yy++) {
      for (let xx = Math.floor(cx * SS - R); xx <= Math.ceil(cx * SS + R); xx++) {
        const dx = xx - cx * SS;
        const dy = yy - cy * SS;
        if (dx * dx + dy * dy <= R * R) set(xx, yy, r, g, b, a);
      }
    }
  };
  const ellipse = (cx, cy, rx, ry, r, g, b, a = 255) => {
    const RX = rx * SS;
    const RY = ry * SS;
    for (let yy = Math.floor(cy * SS - RY); yy <= Math.ceil(cy * SS + RY); yy++) {
      for (let xx = Math.floor(cx * SS - RX); xx <= Math.ceil(cx * SS + RX); xx++) {
        const dx = (xx - cx * SS) / RX;
        const dy = (yy - cy * SS) / RY;
        if (dx * dx + dy * dy <= 1) set(xx, yy, r, g, b, a);
      }
    }
  };
  const roundRect = (x, y, rw, rh, rad, r, g, b, a = 255) => {
    rect(x + rad, y, rw - rad * 2, rh, r, g, b, a);
    rect(x, y + rad, rw, rh - rad * 2, r, g, b, a);
    disc(x + rad, y + rad, rad, r, g, b, a);
    disc(x + rw - rad, y + rad, rad, r, g, b, a);
    disc(x + rad, y + rh - rad, rad, r, g, b, a);
    disc(x + rw - rad, y + rh - rad, rad, r, g, b, a);
  };
  const glow = (cx, cy, rad, r, g, b) => {
    const R = rad * SS;
    for (let yy = Math.floor(cy * SS - R); yy <= Math.ceil(cy * SS + R); yy++) {
      for (let xx = Math.floor(cx * SS - R); xx <= Math.ceil(cx * SS + R); xx++) {
        const dx = (xx - cx * SS) / R;
        const dy = (yy - cy * SS) / R;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < 1) {
          const a = (1 - d) * (1 - d) * 0.85;
          const i = (yy * w + xx) * 4;
          if (i >= 0 && i < data.length) {
            data[i] = Math.min(255, data[i] + r * a);
            data[i + 1] = Math.min(255, data[i + 1] + g * a);
            data[i + 2] = Math.min(255, data[i + 2] + b * a);
            data[i + 3] = 255;
          }
        }
      }
    }
  };
  return { w, data, set, rect, disc, ellipse, roundRect, glow };
}

function drawIcon(size, maskable = false) {
  const c = makeCanvas(size);
  const art = (v) => (maskable ? v * 0.78 + size * 0.11 : v);
  const U = (v) => art(size * v);

  // background wash
  for (let y = 0; y < c.w; y++) {
    const t = y / c.w;
    const r = Math.round(184 - t * 38);
    const g = Math.round(96 - t * 30);
    const b = Math.round(74 - t * 26);
    for (let x = 0; x < c.w; x++) {
      const i = (y * c.w + x) * 4;
      c.data[i] = r;
      c.data[i + 1] = g;
      c.data[i + 2] = b;
      c.data[i + 3] = 255;
    }
  }
  c.glow(size * 0.5, size * 0.22, size * 0.6, 255, 190, 120);

  // confetti
  const dots = [
    [0.2, 0.28, 0xa8, 0xc0, 0x9a],
    [0.82, 0.34, 0xf0, 0xd0, 0x88],
    [0.16, 0.62, 0xe8, 0xa0, 0xb4],
    [0.86, 0.68, 0xf5, 0xe6, 0xc8],
  ];
  for (const [x, y, r, g, b] of dots) {
    c.roundRect(U(x), U(y), size * 0.045, size * 0.026, size * 0.012, r, g, b, 230);
  }

  // plate
  c.ellipse(U(0.5), U(0.79), U(0.34), U(0.055), 244, 232, 208);
  c.ellipse(U(0.5), U(0.785), U(0.3), U(0.042), 214, 190, 158);

  // cake tiers
  c.roundRect(U(0.23), U(0.58), U(0.54), U(0.19), U(0.03), 239, 199, 160);
  c.roundRect(U(0.23), U(0.575), U(0.54), U(0.055), U(0.028), 253, 240, 219);
  c.roundRect(U(0.29), U(0.44), U(0.42), U(0.16), U(0.03), 226, 160, 118);
  c.roundRect(U(0.29), U(0.435), U(0.42), U(0.05), U(0.025), 253, 240, 219);
  c.roundRect(U(0.35), U(0.33), U(0.3), U(0.14), U(0.03), 246, 226, 196);
  c.roundRect(U(0.35), U(0.325), U(0.3), U(0.045), U(0.022), 255, 248, 232);

  // frosting drips
  for (let i = 0; i < 7; i++) {
    const x = 0.25 + i * 0.075;
    c.roundRect(U(x), U(0.56), U(0.038), U(0.055), U(0.019), 253, 240, 219);
  }
  // sprinkles
  const sprinkles = [
    [0.3, 0.5, 196, 105, 74],
    [0.42, 0.47, 232, 196, 107],
    [0.58, 0.51, 143, 163, 135],
    [0.68, 0.48, 217, 160, 180],
    [0.36, 0.66, 232, 196, 107],
    [0.55, 0.69, 196, 105, 74],
    [0.66, 0.65, 143, 163, 135],
  ];
  for (const [x, y, r, g, b] of sprinkles) {
    c.roundRect(U(x), U(y), U(0.035), U(0.015), U(0.007), r, g, b);
  }

  // candle
  c.roundRect(U(0.485), U(0.21), U(0.03), U(0.135), U(0.012), 250, 240, 220);
  c.roundRect(U(0.485), U(0.25), U(0.03), U(0.018), U(0.008), 216, 110, 94);
  c.roundRect(U(0.485), U(0.29), U(0.03), U(0.018), U(0.008), 216, 110, 94);

  // flame + glow
  c.glow(size * 0.5, size * 0.19, size * 0.3, 255, 180, 90);
  c.ellipse(size * 0.5, size * 0.185, size * 0.032, size * 0.05, 255, 205, 110);
  c.ellipse(size * 0.5, size * 0.19, size * 0.017, size * 0.03, 255, 248, 220);

  // soft vignette tint
  for (let y = 0; y < c.w; y++) {
    for (let x = 0; x < c.w; x++) {
      const dx = x / c.w - 0.5;
      const dy = y / c.w - 0.5;
      const d = Math.sqrt(dx * dx + dy * dy) * 1.35;
      if (d > 0.55) {
        const i = (y * c.w + x) * 4;
        const a = Math.min(0.35, (d - 0.55) * 0.7);
        c.data[i] *= 1 - a;
        c.data[i + 1] *= 1 - a;
        c.data[i + 2] *= 1 - a;
      }
    }
  }

  // downsample
  const out = Buffer.alloc(size * size * 4);
  const n = SS * SS;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const i = ((y * SS + sy) * c.w + (x * SS + sx)) * 4;
          r += c.data[i];
          g += c.data[i + 1];
          b += c.data[i + 2];
          a += c.data[i + 3];
        }
      }
      const o = (y * size + x) * 4;
      out[o] = r / n;
      out[o + 1] = g / n;
      out[o + 2] = b / n;
      out[o + 3] = a / n;
    }
  }
  return encodePng(size, size, out);
}

for (const [name, size, maskable] of [
  ["icon-192.png", 192, false],
  ["icon-512.png", 512, false],
  ["icon-maskable-512.png", 512, true],
  ["apple-touch-icon.png", 180, false],
]) {
  writeFileSync(resolve(outDir, name), drawIcon(size, maskable));
  console.log("wrote", name);
}
