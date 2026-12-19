import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

// Pure-Node anti-aliased PNG generator for ВольтМастер PWA icons
function crc32(buf) {
  let crc = -1;
  for (let i = 0; i < buf.length; i++) {
    crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ buf[i]) & 0xff];
  }
  return (crc ^ -1) >>> 0;
}

const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[i] = c;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([len, combined, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0;
    rgba.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function sdRoundedBox(px, py, bx, by, r) {
  const qx = Math.abs(px) - bx + r;
  const qy = Math.abs(py) - by + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

function pointInPoly(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1];
    const xj = poly[j][0], yj = poly[j][1];
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function distToSeg(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - x1, py - y1);
  const t = clamp01(((px - x1) * dx + (py - y1) * dy) / len2);
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function sdPoly(px, py, poly) {
  let d = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    d = Math.min(d, distToSeg(px, py, poly[j][0], poly[j][1], poly[i][0], poly[i][1]));
  }
  return pointInPoly(px, py, poly) ? -d : d;
}

function blend(dst, srcR, srcG, srcB, alpha) {
  const a = clamp01(alpha);
  dst[0] = dst[0] * (1 - a) + srcR * a;
  dst[1] = dst[1] * (1 - a) + srcG * a;
  dst[2] = dst[2] * (1 - a) + srcB * a;
}

function renderIcon(size, { maskable = false, rounded = true } = {}) {
  const buf = Buffer.alloc(size * size * 4);
  // Scale inner artwork inside safe zone when maskable (72% scale, 14% padding each side)
  const artScale = maskable ? 0.72 : 0.96;

  // Normalized polygon for electric bolt in [-0.5, 0.5] space
  const boltPoly = [
    [0.043, -0.27],
    [-0.145, 0.027],
    [-0.008, 0.027],
    [-0.051, 0.27],
    [0.152, -0.039],
    [0.012, -0.039],
  ];

  const aa = 1.5 / size;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size - 0.5;
      const v = (y + 0.5) / size - 0.5;

      // Outer shape alpha
      let outerAlpha = 1;
      if (rounded && !maskable) {
        const dOuter = sdRoundedBox(u, v, 0.5, 0.5, 0.11);
        outerAlpha = 1 - smoothstep(-aa, aa, dOuter);
      }

      // Background deep midnight + radial cobalt glow at top center
      const glowDist = Math.hypot(u, v + 0.26);
      const glow = Math.pow(clamp01(1 - glowDist / 0.75), 2.1);
      const rgb = [
        5 + glow * 32,
        10 + glow * 88,
        24 + glow * 210,
      ];

      // Transform into artwork space
      const au = u / artScale;
      const av = v / artScale;

      // Subtle inner border ring (non-maskable)
      if (!maskable) {
        const ringDist = Math.abs(sdRoundedBox(u, v, 0.465, 0.465, 0.095));
        const ringAlpha = (1 - smoothstep(0, aa * 2.2, ringDist)) * 0.28;
        blend(rgb, 96, 165, 250, ringAlpha);
      }

      // 4 QR finder corner squares (micro-modules)
      const corners = [
        [-0.225, -0.225],
        [0.225, -0.225],
        [-0.225, 0.225],
        [0.225, 0.225],
      ];
      for (const [cx, cy] of corners) {
        const dFrame = Math.abs(sdRoundedBox(au - cx, av - cy, 0.058, 0.058, 0.014)) - 0.012;
        const frameA = 1 - smoothstep(-aa, aa, dFrame);
        blend(rgb, 59, 130, 246, frameA * 0.92);

        const dDot = sdRoundedBox(au - cx, av - cy, 0.024, 0.024, 0.006);
        const dotA = 1 - smoothstep(-aa, aa, dDot);
        blend(rgb, 96, 165, 250, dotA * 0.95);
      }

      // Bolt aura glow
      const boltGlow = Math.exp(-Math.hypot(au, av) * 5.5) * 0.28;
      blend(rgb, 200, 245, 58, boltGlow);

      // Electric bolt
      const dBolt = sdPoly(au, av, boltPoly);
      const boltA = 1 - smoothstep(-aa, aa, dBolt);
      const tGrad = clamp01((av + 0.27) / 0.54);
      const br = 224 - tGrad * 44;
      const bg = 255 - tGrad * 20;
      const bb = 82 - tGrad * 55;
      blend(rgb, br, bg, bb, boltA);

      const idx = (y * size + x) * 4;
      buf[idx] = Math.round(clamp01(rgb[0] / 255) * 255);
      buf[idx + 1] = Math.round(clamp01(rgb[1] / 255) * 255);
      buf[idx + 2] = Math.round(clamp01(rgb[2] / 255) * 255);
      buf[idx + 3] = Math.round(outerAlpha * 255);
    }
  }
  return encodePNG(size, size, buf);
}

const outDir = path.resolve('public');
fs.mkdirSync(outDir, { recursive: true });

fs.writeFileSync(path.join(outDir, 'pwa-192x192.png'), renderIcon(192, { maskable: false, rounded: true }));
fs.writeFileSync(path.join(outDir, 'pwa-512x512.png'), renderIcon(512, { maskable: false, rounded: true }));
fs.writeFileSync(path.join(outDir, 'pwa-maskable-512x512.png'), renderIcon(512, { maskable: true, rounded: false }));
fs.writeFileSync(path.join(outDir, 'apple-touch-icon.png'), renderIcon(180, { maskable: false, rounded: false }));

console.log('Generated PWA PNG icons in public/');
