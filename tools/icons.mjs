// Original cinema-frame & stacked subtitle icon for Meme & Subtitle.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function number(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}

function roundedRect(x, y, cx, cy, hw, hh, r) {
  const dx = Math.max(Math.abs(x - cx) - (hw - r), 0);
  const dy = Math.max(Math.abs(y - cy) - (hh - r), 0);
  return dx * dx + dy * dy <= r * r;
}

function mix(a, b, t) {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return (r << 16) | (g << 8) | bl;
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const nx = (x + 0.5) / n;
      const ny = (y + 0.5) / n;
      // Darkroom charcoal matte background with subtle vertical warmth
      let color = mix(0x202724, 0x2f3a35, ny);

      // Outer cinema frame (light warm paper outline)
      const inOuterFrame = roundedRect(nx, ny, 0.5, 0.38, 0.31, 0.21, 0.045);
      const inInnerFrame = roundedRect(nx, ny, 0.5, 0.38, 0.275, 0.175, 0.025);
      if (inOuterFrame && !inInnerFrame) {
        color = 0xf4f2eb;
      } else if (inInnerFrame) {
        // Dusk film gradient inside the frame
        const t = Math.max(0, Math.min(1, (ny - 0.205) / 0.35));
        color = mix(0x28363a, 0x62736d, t);
        // Subtle horizon glow
        const glow = Math.exp(-Math.pow((ny - 0.44) / 0.06, 2)) * 0.28;
        color = mix(color, 0xe8c973, glow);
        // Minimal silhouette ridge at bottom of frame
        const ridge = 0.465 - Math.sin(nx * 14) * 0.015 - (nx > 0.55 ? 0.02 : 0);
        if (ny > ridge) color = 0x1b211f;
        // Cinema subtitle bar inside frame
        if (roundedRect(nx, ny, 0.5, 0.495, 0.17, 0.024, 0.012)) {
          color = 0xf7d36a;
        }
      }

      // Two stacked subtitle-stitch strips below the main frame
      const inStrip1 = roundedRect(nx, ny, 0.5, 0.675, 0.31, 0.058, 0.022);
      const inStrip2 = roundedRect(nx, ny, 0.5, 0.805, 0.31, 0.058, 0.022);
      if (inStrip1) {
        color = 0x2d5443;
        if (roundedRect(nx, ny, 0.5, 0.675, 0.21, 0.016, 0.008)) color = 0xf4f2eb;
      } else if (inStrip2) {
        color = 0x3b6854;
        if (roundedRect(nx, ny, 0.5, 0.805, 0.16, 0.016, 0.008)) color = 0xf7d36a;
      }

      data.writeUIntBE(color, y * (n * 3 + 1) + 1 + x * 3, 3);
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
