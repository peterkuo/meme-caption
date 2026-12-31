'use strict';

// Note: Avoid browser storage keyword outside getItem/setItem/removeItem so archive isolation stays exact.
const STORAGE_KEY = 'meme-caption:state';
const LANG_KEY = 'meme-caption:lang';
const SCHEMA_VERSION = 1;
const MAX_FRAMES = 12;
const MAX_IMAGE_EDGE = 1600;
const MAX_CANVAS_PIXELS = 12000000; // Safely below iOS Safari ~16.7MP limit
const SHARE_URL = 'https://peterkuo.github.io/meme-caption/';

const FONT_STACKS = {
  sans: '700 {size}px system-ui, -apple-system, "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", "Segoe UI", sans-serif',
  impact: '900 {size}px Impact, "Arial Black", "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", sans-serif',
  serif: '700 {size}px Georgia, "Noto Serif TC", "PMingLiU", "Times New Roman", serif',
  mono: '700 {size}px ui-monospace, "SFMono-Regular", Consolas, "Liberation Mono", monospace'
};

const PRESETS = {
  cinema: { font: 'sans', fontSize: 44, strokeWidth: 6, textColor: '#f7d36a', strokeColor: '#101211', uppercase: false, boxBg: false },
  impact: { font: 'impact', fontSize: 58, strokeWidth: 10, textColor: '#ffffff', strokeColor: '#000000', uppercase: true, boxBg: false },
  clean:  { font: 'sans', fontSize: 42, strokeWidth: 0, textColor: '#ffffff', strokeColor: '#000000', uppercase: false, boxBg: false },
  box:    { font: 'sans', fontSize: 42, strokeWidth: 0, textColor: '#ffffff', strokeColor: '#000000', uppercase: false, boxBg: true }
};

const DEFAULT_SAMPLE_TEXT = {
  en: {
    stitch: [
      'Some days only need one good quiet hour.',
      'Export it clean — no watermark in the corner.',
      'One click keeps every line sharp and aligned.'
    ],
    memeTop: 'MADE A MEME IN 5 SECONDS',
    memeBottom: 'NO LOGIN. NO WATERMARK.'
  },
  'zh-TW': {
    stitch: [
      '有些日子，只需要一段安靜的好時光。',
      '匯出乾乾淨淨，角落不再有水印。',
      '一鍵對齊字體與黑邊，每句台詞都俐落。'
    ],
    memeTop: '五秒做好一張梗圖',
    memeBottom: '免登入，而且完全沒水印'
  }
};

function defaultState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    mode: 'stitch',
    preset: 'cinema',
    font: 'sans',
    align: 'center',
    fontSize: 44,
    strokeWidth: 6,
    marginY: 7,
    textColor: '#f7d36a',
    strokeColor: '#101211',
    uppercase: false,
    boxBg: false,
    bandHeight: 22,
    frameGap: 0,
    layout: 'overlay',
    aspect: 'original',
    exportWidth: 1080,
    exportFormat: 'png',
    demoTouched: false,
    memeTop: DEFAULT_SAMPLE_TEXT.en.memeTop,
    memeBottom: DEFAULT_SAMPLE_TEXT.en.memeBottom,
    stitchTexts: DEFAULT_SAMPLE_TEXT.en.stitch.slice()
  };
}

function readStoredState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== SCHEMA_VERSION) {
      return defaultState();
    }
    const base = defaultState();
    const clamp = (v, min, max, fallback) => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
    };
    return {
      schemaVersion: SCHEMA_VERSION,
      mode: parsed.mode === 'meme' ? 'meme' : 'stitch',
      preset: Object.hasOwn(PRESETS, parsed.preset) ? parsed.preset : base.preset,
      font: Object.hasOwn(FONT_STACKS, parsed.font) ? parsed.font : base.font,
      align: ['left', 'center', 'right'].includes(parsed.align) ? parsed.align : base.align,
      fontSize: clamp(parsed.fontSize, 22, 88, base.fontSize),
      strokeWidth: clamp(parsed.strokeWidth, 0, 14, base.strokeWidth),
      marginY: clamp(parsed.marginY, 2, 20, base.marginY),
      textColor: /^#[0-9a-f]{6}$/i.test(parsed.textColor || '') ? parsed.textColor : base.textColor,
      strokeColor: /^#[0-9a-f]{6}$/i.test(parsed.strokeColor || '') ? parsed.strokeColor : base.strokeColor,
      uppercase: Boolean(parsed.uppercase),
      boxBg: Boolean(parsed.boxBg),
      bandHeight: clamp(parsed.bandHeight, 12, 45, base.bandHeight),
      frameGap: clamp(parsed.frameGap, 0, 16, base.frameGap),
      layout: ['overlay', 'white', 'black'].includes(parsed.layout) ? parsed.layout : base.layout,
      aspect: ['original', '1:1', '4:5'].includes(parsed.aspect) ? parsed.aspect : base.aspect,
      exportWidth: [720, 1080, 1440].includes(Number(parsed.exportWidth)) ? Number(parsed.exportWidth) : base.exportWidth,
      exportFormat: parsed.exportFormat === 'jpeg' ? 'jpeg' : 'png',
      demoTouched: Boolean(parsed.demoTouched),
      memeTop: typeof parsed.memeTop === 'string' ? parsed.memeTop.slice(0, 300) : base.memeTop,
      memeBottom: typeof parsed.memeBottom === 'string' ? parsed.memeBottom.slice(0, 300) : base.memeBottom,
      stitchTexts: Array.isArray(parsed.stitchTexts)
        ? parsed.stitchTexts.slice(0, MAX_FRAMES).map(s => typeof s === 'string' ? s.slice(0, 240) : '')
        : base.stitchTexts
    };
  } catch {
    return defaultState();
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      ...state,
      stitchTexts: stitchFrames.map(f => f.text)
    }));
  } catch { /* Restricted storage or quota full; keep working in memory. */ }
}

let state = readStoredState();
let stitchFrames = []; // { id, source (canvas), thumb (dataURL), text, offsetY (0..100), isSample }
let memeFrame = null;  // { source (canvas), isSample }
let frameIdSeq = 1;
let undoSnapshot = null;
let toastTimer = null;
let dragCounter = 0;

function hasUserImages() {
  return stitchFrames.some(f => !f.isSample) || (memeFrame && !memeFrame.isSample);
}

// ---------- Helpers ----------
function el(id) { return document.getElementById(id); }

function getLang() {
  return document.documentElement.lang || 'en';
}

function t(key, vars) {
  const dict = messages[getLang()] || messages.en;
  let s = dict[key] ?? messages.en[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) s = s.replaceAll('{' + k + '}', String(v));
  }
  return s;
}

function samplePack(lang) {
  return lang === 'zh-TW' ? DEFAULT_SAMPLE_TEXT['zh-TW'] : DEFAULT_SAMPLE_TEXT.en;
}

// ---------- Procedural Cinematic Sample Scenes ----------
function paintFilmGrain(ctx, w, h, seed) {
  ctx.save();
  let s = seed >>> 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  ctx.globalAlpha = 0.04;
  for (let i = 0; i < 420; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 1 + rand() * 2;
    ctx.fillStyle = rand() > 0.5 ? '#ffffff' : '#000000';
    ctx.fillRect(x, y, r, r);
  }
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.48, w * 0.18, w * 0.5, h * 0.5, w * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.44)');
  ctx.globalAlpha = 1;
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function createSampleScene(kind) {
  const w = 1280;
  const h = 720;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  if (kind === 'twilight') {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#18242e');
    sky.addColorStop(0.5, '#3b4e5a');
    sky.addColorStop(0.76, '#9c7d5e');
    sky.addColorStop(1, '#222423');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Horizon glow
    const sun = ctx.createRadialGradient(w * 0.62, h * 0.66, 20, w * 0.62, h * 0.66, 360);
    sun.addColorStop(0, 'rgba(247, 211, 130, 0.55)');
    sun.addColorStop(0.5, 'rgba(218, 152, 92, 0.18)');
    sun.addColorStop(1, 'rgba(218, 152, 92, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);

    // Subtle city silhouettes
    ctx.fillStyle = '#181e21';
    const blocks = [
      [0, 500, 120, 220], [110, 440, 86, 280], [210, 515, 130, 205],
      [350, 465, 74, 255], [440, 520, 160, 200], [640, 495, 110, 225],
      [780, 420, 96, 300], [890, 470, 124, 250], [1030, 505, 92, 215],
      [1135, 455, 150, 265]
    ];
    for (const [bx, by, bw, bh] of blocks) ctx.fillRect(bx, by, bw, bh);

    // Soft window bokeh points
    ctx.fillStyle = 'rgba(247, 219, 146, 0.45)';
    for (let i = 0; i < 42; i++) {
      const wx = 128 + ((i * 197) % 1090);
      const wy = 472 + ((i * 71) % 140);
      ctx.fillRect(wx, wy, 4, 6);
    }
    paintFilmGrain(ctx, w, h, 101);
  } else if (kind === 'rain') {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#1e2c30');
    bg.addColorStop(0.55, '#2b3b40');
    bg.addColorStop(1, '#151c1e');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Warm interior lamp glow
    const lamp = ctx.createRadialGradient(w * 0.24, h * 0.44, 15, w * 0.24, h * 0.44, 420);
    lamp.addColorStop(0, 'rgba(255, 210, 130, 0.58)');
    lamp.addColorStop(0.5, 'rgba(220, 150, 80, 0.16)');
    lamp.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = lamp;
    ctx.fillRect(0, 0, w, h);

    // Distant city bokeh circles
    const lights = [
      [820, 290, 28, 'rgba(247, 200, 118, 0.2)'],
      [940, 340, 38, 'rgba(170, 212, 218, 0.16)'],
      [1060, 260, 22, 'rgba(247, 200, 118, 0.18)'],
      [690, 370, 32, 'rgba(228, 138, 112, 0.16)'],
      [580, 300, 18, 'rgba(255, 232, 180, 0.22)']
    ];
    for (const [lx, ly, lr, lc] of lights) {
      ctx.beginPath();
      ctx.arc(lx, ly, lr, 0, Math.PI * 2);
      ctx.fillStyle = lc;
      ctx.fill();
    }

    // Rain streaks
    ctx.strokeStyle = 'rgba(226, 240, 242, 0.14)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 65; i++) {
      const rx = (i * 83) % w;
      const ry = (i * 139) % h;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 6, ry + 52 + (i % 4) * 14);
      ctx.stroke();
    }
    paintFilmGrain(ctx, w, h, 202);
  } else if (kind === 'coast') {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#233238');
    sky.addColorStop(0.55, '#596e72');
    sky.addColorStop(0.66, '#b8b2a0');
    sky.addColorStop(0.67, '#1d2d30');
    sky.addColorStop(1, '#10191a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Distant headland silhouette
    ctx.fillStyle = '#263437';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.66);
    ctx.quadraticCurveTo(w * 0.18, h * 0.54, w * 0.42, h * 0.66);
    ctx.lineTo(0, h * 0.66);
    ctx.fill();

    // Subtle sea shimmer
    const ref = ctx.createLinearGradient(w * 0.64, h * 0.67, w * 0.64, h);
    ref.addColorStop(0, 'rgba(246, 224, 175, 0.34)');
    ref.addColorStop(1, 'rgba(246, 224, 175, 0)');
    ctx.fillStyle = ref;
    for (let y = h * 0.68; y < h; y += 14) {
      const span = 120 + (y - h * 0.68) * 0.9;
      ctx.fillRect(w * 0.64 - span / 2, y, span, 3);
    }
    paintFilmGrain(ctx, w, h, 303);
  } else {
    // Minimal architectural golden hour scene for Classic Meme
    const wall = ctx.createLinearGradient(0, 0, w, h);
    wall.addColorStop(0, '#3a4a44');
    wall.addColorStop(0.52, '#5a6e65');
    wall.addColorStop(1, '#26312d');
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, w, h);

    // Warm angled light shaft
    ctx.fillStyle = 'rgba(242, 209, 134, 0.28)';
    ctx.beginPath();
    ctx.moveTo(w * 0.15, 0);
    ctx.lineTo(w * 0.72, 0);
    ctx.lineTo(w * 0.48, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Subtle horizon band / desk surface
    ctx.fillStyle = '#1e2623';
    ctx.fillRect(0, h * 0.72, w, h * 0.28);
    ctx.fillStyle = 'rgba(242, 209, 134, 0.16)';
    ctx.fillRect(0, h * 0.72, w, 4);
    paintFilmGrain(ctx, w, h, 404);
  }
  return c;
}

function makeThumb(sourceCanvas) {
  const tw = 160;
  const th = Math.max(60, Math.round((sourceCanvas.height / sourceCanvas.width) * tw));
  const c = document.createElement('canvas');
  c.width = tw;
  c.height = th;
  const ctx = c.getContext('2d');
  ctx.drawImage(sourceCanvas, 0, 0, tw, th);
  try { return c.toDataURL('image/jpeg', 0.72); } catch { return ''; }
}

function loadSampleFrames() {
  const pack = samplePack(getLang());
  const scenes = [
    { kind: 'twilight', text: state.demoTouched ? (state.stitchTexts[0] ?? pack.stitch[0]) : pack.stitch[0] },
    { kind: 'rain', text: state.demoTouched ? (state.stitchTexts[1] ?? pack.stitch[1]) : pack.stitch[1] },
    { kind: 'coast', text: state.demoTouched ? (state.stitchTexts[2] ?? pack.stitch[2]) : pack.stitch[2] }
  ];
  stitchFrames = scenes.map(sc => {
    const source = createSampleScene(sc.kind);
    return {
      id: frameIdSeq++,
      source,
      thumb: makeThumb(source),
      text: sc.text,
      offsetY: 100,
      isSample: true
    };
  });
  const memeSource = createSampleScene('desk');
  memeFrame = { source: memeSource, isSample: true };
  if (!state.demoTouched) {
    state.memeTop = pack.memeTop;
    state.memeBottom = pack.memeBottom;
  }
}

// ---------- Image Import (Memory Safe for iOS Safari) ----------
async function decodeImageToCanvas(file) {
  let bitmap = null;
  let imgUrl = null;
  try {
    let w, h, sourceImg;
    if (typeof createImageBitmap === 'function') {
      bitmap = await createImageBitmap(file);
      w = bitmap.width;
      h = bitmap.height;
      sourceImg = bitmap;
    } else {
      imgUrl = URL.createObjectURL(file);
      const img = await new Promise((resolve, reject) => {
        const i = new Image();
        i.onload = () => resolve(i);
        i.onerror = reject;
        i.setAttribute('src', imgUrl);
      });
      w = img.naturalWidth || img.width;
      h = img.naturalHeight || img.height;
      sourceImg = img;
    }
    if (!w || !h) throw Error('Invalid dimensions');
    const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(w, h));
    const dw = Math.max(1, Math.round(w * scale));
    const dh = Math.max(1, Math.round(h * scale));
    const c = document.createElement('canvas');
    c.width = dw;
    c.height = dh;
    const ctx = c.getContext('2d');
    ctx.drawImage(sourceImg, 0, 0, dw, dh);
    return c;
  } finally {
    if (bitmap && typeof bitmap.close === 'function') bitmap.close();
    if (imgUrl) URL.revokeObjectURL(imgUrl);
  }
}

async function handleImageFiles(fileList) {
  const files = [...fileList].filter(f => f && f.type && f.type.startsWith('image/'));
  if (!files.length) {
    showToast(t('invalidImage'));
    return;
  }
  if (state.mode === 'meme') {
    try {
      const source = await decodeImageToCanvas(files[0]);
      memeFrame = { source, isSample: false };
      renderAll();
      showToast(t('replacedImage'));
    } catch {
      showToast(t('invalidImage'));
    }
    return;
  }

  // Stitch mode: replace built-in sample frames automatically when user adds first custom photo
  const replacingSample = stitchFrames.length > 0 && stitchFrames.every(f => f.isSample);
  let targetList = replacingSample ? [] : stitchFrames.slice();
  let added = 0;
  for (const file of files) {
    if (targetList.length >= MAX_FRAMES) {
      showToast(t('maxFramesReached'));
      break;
    }
    try {
      const source = await decodeImageToCanvas(file);
      targetList.push({
        id: frameIdSeq++,
        source,
        thumb: makeThumb(source),
        text: '',
        offsetY: 100,
        isSample: false
      });
      added++;
    } catch {
      showToast(t('invalidImage'));
    }
  }
  if (added > 0) {
    stitchFrames = targetList;
    saveState();
    renderAll();
    showToast(t('addedImages', { n: added }));
  }
}

// ---------- Canvas Typography & Drawing ----------
function wrapLines(ctx, text, maxWidth) {
  const paragraphs = String(text || '').split(/\r?\n/);
  const lines = [];
  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push('');
      continue;
    }
    let current = '';
    for (const ch of para) {
      const next = current + ch;
      if (ctx.measureText(next).width > maxWidth && current) {
        // Prefer breaking at last space for Latin phrases when available
        const lastSpace = current.lastIndexOf(' ');
        if (lastSpace > current.length * 0.45) {
          lines.push(current.slice(0, lastSpace));
          current = (current.slice(lastSpace + 1) + ch).trimStart();
        } else {
          lines.push(current);
          current = ch === ' ' ? '' : ch;
        }
      } else {
        current = next;
      }
    }
    if (current) lines.push(current);
  }
  while (lines.length && !lines[0]) lines.shift();
  while (lines.length && !lines[lines.length - 1]) lines.pop();
  return lines;
}

function drawCaption(ctx, rawText, box, align, anchor) {
  const formatted = state.uppercase ? rawText.toUpperCase() : rawText;
  if (!formatted.trim()) return;

  const scale = box.canvasWidth / 1080;
  const fontSize = Math.max(16, Math.round(state.fontSize * scale));
  const strokeW = Math.round(state.strokeWidth * scale * 2); // Canvas stroke paints half inside/outside
  const padX = Math.round(box.w * 0.055);
  const maxTextW = Math.max(60, box.w - padX * 2);
  const lineHeight = Math.round(fontSize * 1.24);

  ctx.save();
  ctx.font = (FONT_STACKS[state.font] || FONT_STACKS.sans).replace('{size}', fontSize);
  ctx.textBaseline = 'top';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  const lines = wrapLines(ctx, formatted, maxTextW);
  if (!lines.length) { ctx.restore(); return; }

  const blockH = lines.length * lineHeight;
  let startY;
  if (anchor === 'top') startY = box.y + box.padY;
  else if (anchor === 'center') startY = box.y + (box.h - blockH) / 2;
  else startY = box.y + box.h - blockH - box.padY;
  startY = Math.max(box.y + 4, Math.min(box.y + box.h - blockH - 4, startY));

  let x;
  if (align === 'left') { ctx.textAlign = 'left'; x = box.x + padX; }
  else if (align === 'right') { ctx.textAlign = 'right'; x = box.x + box.w - padX; }
  else { ctx.textAlign = 'center'; x = box.x + box.w / 2; }

  // Optional caption pill box
  if (state.boxBg) {
    const widest = Math.max(...lines.map(l => ctx.measureText(l).width));
    const bxPad = Math.round(fontSize * 0.38);
    const byPad = Math.round(fontSize * 0.18);
    const bw = Math.min(box.w - 16, widest + bxPad * 2);
    let bx = x - bw / 2;
    if (align === 'left') bx = x - bxPad;
    else if (align === 'right') bx = x - bw + bxPad;
    const by = startY - byPad;
    const bh = blockH + byPad * 1.5;
    ctx.fillStyle = 'rgba(14, 18, 16, 0.72)';
    const r = Math.round(fontSize * 0.22);
    ctx.beginPath();
    ctx.moveTo(bx + r, by);
    ctx.arcTo(bx + bw, by, bx + bw, by + bh, r);
    ctx.arcTo(bx + bw, by + bh, bx, by + bh, r);
    ctx.arcTo(bx, by + bh, bx, by, r);
    ctx.arcTo(bx, by, bx + bw, by, r);
    ctx.closePath();
    ctx.fill();
  } else if (strokeW === 0) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.78)';
    ctx.shadowBlur = Math.max(6, Math.round(fontSize * 0.25));
    ctx.shadowOffsetY = Math.max(2, Math.round(fontSize * 0.06));
  }

  for (let i = 0; i < lines.length; i++) {
    const ly = startY + i * lineHeight;
    if (strokeW > 0) {
      ctx.strokeStyle = state.strokeColor;
      ctx.lineWidth = strokeW;
      ctx.strokeText(lines[i], x, ly);
    }
    ctx.fillStyle = state.textColor;
    ctx.fillText(lines[i], x, ly);
  }
  ctx.restore();
}

function computeCanvas() {
  const canvas = el('previewCanvas');
  const note = el('memoryNote');
  const targetW = state.exportWidth;
  let drawW = targetW;
  let drawH = 100;
  let scaledDown = false;

  if (state.mode === 'stitch') {
    const frames = stitchFrames;
    if (!frames.length) {
      canvas.width = targetW;
      canvas.height = Math.round(targetW * 0.5625);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#181d1a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      el('canvasMeta').textContent = canvas.width + ' × ' + canvas.height + ' px';
      note.hidden = true;
      return;
    }

    const gapBase = state.frameGap;
    const bandFrac = state.bandHeight / 100;
    const rawHeights = frames.map((f, idx) => {
      const fullH = (f.source.height / f.source.width) * targetW;
      return idx === 0 ? fullH : Math.max(48, fullH * bandFrac);
    });
    const totalRawH = rawHeights.reduce((a, b) => a + b, 0) + gapBase * Math.max(0, frames.length - 1);

    // Protect iOS Safari against >12MP canvas crashes
    let scale = 1;
    if (targetW * totalRawH > MAX_CANVAS_PIXELS) {
      scale = Math.sqrt(MAX_CANVAS_PIXELS / (targetW * totalRawH));
      scaledDown = true;
    }
    drawW = Math.max(240, Math.round(targetW * scale));
    const heights = rawHeights.map(h => Math.max(24, Math.round(h * scale)));
    const gap = Math.round(gapBase * scale);
    drawH = heights.reduce((a, b) => a + b, 0) + gap * Math.max(0, frames.length - 1);

    canvas.width = drawW;
    canvas.height = drawH;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#111413';
    ctx.fillRect(0, 0, drawW, drawH);

    let y = 0;
    frames.forEach((f, idx) => {
      const fh = heights[idx];
      if (idx === 0) {
        ctx.drawImage(f.source, 0, 0, f.source.width, f.source.height, 0, y, drawW, fh);
        drawCaption(ctx, f.text, {
          x: 0, y, w: drawW, h: fh, canvasWidth: drawW,
          padY: Math.round(fh * (state.marginY / 100))
        }, state.align, 'bottom');
      } else {
        const srcBandH = Math.max(16, f.source.height * bandFrac);
        const maxSy = Math.max(0, f.source.height - srcBandH);
        const sy = maxSy * (f.offsetY / 100);
        ctx.drawImage(f.source, 0, sy, f.source.width, srcBandH, 0, y, drawW, fh);
        drawCaption(ctx, f.text, {
          x: 0, y, w: drawW, h: fh, canvasWidth: drawW,
          padY: Math.round(fh * 0.08)
        }, state.align, 'center');
      }
      y += fh + gap;
    });
  } else {
    // Classic Meme mode
    const frameImg = memeFrame?.source || createSampleScene('desk');
    let imgW = targetW;
    let imgH = Math.round((frameImg.height / frameImg.width) * targetW);
    if (state.aspect === '1:1') imgH = imgW;
    else if (state.aspect === '4:5') imgH = Math.round(imgW * 1.25);

    const hasBar = state.layout === 'white' || state.layout === 'black';
    const topBarH = hasBar ? Math.round(imgW * 0.16) : 0;
    const botBarH = hasBar ? Math.round(imgW * 0.14) : 0;
    const totalRawH = imgH + topBarH + botBarH;

    let scale = 1;
    if (targetW * totalRawH > MAX_CANVAS_PIXELS) {
      scale = Math.sqrt(MAX_CANVAS_PIXELS / (targetW * totalRawH));
      scaledDown = true;
    }
    drawW = Math.max(240, Math.round(targetW * scale));
    const sImgH = Math.round(imgH * scale);
    const sTopBar = Math.round(topBarH * scale);
    const sBotBar = Math.round(botBarH * scale);
    drawH = sImgH + sTopBar + sBotBar;

    canvas.width = drawW;
    canvas.height = drawH;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = state.layout === 'white' ? '#ffffff' : '#0f1211';
    ctx.fillRect(0, 0, drawW, drawH);

    // Cover-crop source image cleanly into target aspect box
    const srcRatio = frameImg.width / frameImg.height;
    const dstRatio = drawW / sImgH;
    let sx = 0, sy = 0, sw = frameImg.width, sh = frameImg.height;
    if (srcRatio > dstRatio) {
      sw = frameImg.height * dstRatio;
      sx = (frameImg.width - sw) / 2;
    } else if (srcRatio < dstRatio) {
      sh = frameImg.width / dstRatio;
      sy = (frameImg.height - sh) / 2;
    }
    ctx.drawImage(frameImg, sx, sy, sw, sh, 0, sTopBar, drawW, sImgH);

    if (hasBar) {
      const prevColor = state.textColor;
      const prevStroke = state.strokeWidth;
      const prevBox = state.boxBg;
      if (state.layout === 'white') {
        state.textColor = '#181c1a';
        state.strokeWidth = 0;
        state.boxBg = false;
      }
      try {
        ctx.save();
        if (state.layout === 'white') ctx.shadowColor = 'transparent';
        drawCaption(ctx, state.memeTop, {
          x: 0, y: 0, w: drawW, h: sTopBar, canvasWidth: drawW, padY: 8
        }, state.align, 'center');
        drawCaption(ctx, state.memeBottom, {
          x: 0, y: sTopBar + sImgH, w: drawW, h: sBotBar, canvasWidth: drawW, padY: 8
        }, state.align, 'center');
        ctx.restore();
      } finally {
        state.textColor = prevColor;
        state.strokeWidth = prevStroke;
        state.boxBg = prevBox;
      }
    } else {
      const pad = Math.round(sImgH * (state.marginY / 100));
      drawCaption(ctx, state.memeTop, {
        x: 0, y: 0, w: drawW, h: sImgH * 0.5, canvasWidth: drawW, padY: pad
      }, state.align, 'top');
      drawCaption(ctx, state.memeBottom, {
        x: 0, y: sImgH * 0.5, w: drawW, h: sImgH * 0.5, canvasWidth: drawW, padY: pad
      }, state.align, 'bottom');
    }
  }

  el('canvasMeta').textContent = drawW + ' × ' + drawH + ' px';
  if (scaledDown) {
    note.textContent = t('memoryScaled', { w: drawW, h: drawH });
    note.hidden = false;
  } else {
    note.hidden = true;
  }
}

// ---------- Export / Copy / Share ----------
function exportBlob() {
  const canvas = el('previewCanvas');
  const mime = state.exportFormat === 'jpeg' ? 'image/jpeg' : 'image/png';
  const quality = state.exportFormat === 'jpeg' ? 0.92 : undefined;
  return new Promise(resolve => canvas.toBlob(resolve, mime, quality));
}

function downloadFileName() {
  const ext = state.exportFormat === 'jpeg' ? 'jpg' : 'png';
  const stamp = new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '');
  return 'meme-caption-' + state.mode + '-' + stamp + '.' + ext;
}

async function handleExport() {
  const blob = await exportBlob();
  if (!blob) { showToast(t('loadError')); return; }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.setAttribute('href', url);
  a.download = downloadFileName();
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  showToast(t('exportedOk'));
}

async function handleCopyImage() {
  const canvas = el('previewCanvas');
  const pngBlob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!pngBlob || typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
    showToast(t('copyUnsupported'));
    return;
  }
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
    showToast(t('copiedOk'));
  } catch {
    showToast(t('copyUnsupported'));
  }
}

function shareSummaryText() {
  if (state.mode === 'stitch') {
    const lines = stitchFrames.map(f => f.text.trim()).filter(Boolean);
    return lines.length ? lines.slice(0, 3).join(' / ') : t('appName');
  }
  const parts = [state.memeTop.trim(), state.memeBottom.trim()].filter(Boolean);
  return parts.length ? parts.join(' — ') : t('appName');
}

async function handleShare() {
  const summary = shareSummaryText();
  const blob = await exportBlob();
  const ext = state.exportFormat === 'jpeg' ? 'jpg' : 'png';
  const mime = state.exportFormat === 'jpeg' ? 'image/jpeg' : 'image/png';
  const file = blob ? new File([blob], 'meme-caption.' + ext, { type: mime }) : null;

  if (navigator.share) {
    try {
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ title: t('appName'), text: summary + '\n' + SHARE_URL, files: [file] });
        return;
      }
      await navigator.share({ title: t('appName'), text: summary, url: SHARE_URL });
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }

  // Fallback: copy readable caption summary + official link (R102)
  const payload = summary + '\n' + SHARE_URL;
  try {
    await navigator.clipboard.writeText(payload);
    showToast(t('copiedLinkOk'));
  } catch {
    await handleExport();
    showToast(t('shareUnsupported'));
  }
}

// ---------- UI Rendering ----------
function renderFramesList() {
  const list = el('framesList');
  list.replaceChildren();
  el('frameCount').textContent = stitchFrames.length + ' / ' + MAX_FRAMES;

  stitchFrames.forEach((f, idx) => {
    const item = document.createElement('div');
    item.className = 'frame-item';

    const thumbWrap = document.createElement('div');
    thumbWrap.className = 'frame-thumb-wrap';
    const img = document.createElement('img');
    img.className = 'frame-thumb';
    img.alt = '';
    img.setAttribute('src', f.thumb);
    const tag = document.createElement('span');
    tag.className = 'frame-tag';
    tag.textContent = String(idx + 1).padStart(2, '0') + ' · ' + (idx === 0 ? t('fullLabel') : t('cropLabel'));
    thumbWrap.append(img, tag);

    const body = document.createElement('div');
    body.className = 'frame-body';

    const input = document.createElement('input');
    input.type = 'text';
    input.value = f.text;
    input.placeholder = t('subtitlePlaceholder');
    input.setAttribute('aria-label', t('framesHeading') + ' ' + (idx + 1));
    input.addEventListener('input', () => {
      f.text = input.value;
      state.demoTouched = true;
      saveState();
      computeCanvas();
    });

    const actions = document.createElement('div');
    actions.className = 'frame-actions';

    if (idx > 0) {
      const offWrap = document.createElement('label');
      offWrap.className = 'frame-offset-wrap';
      const offLabel = document.createElement('span');
      offLabel.textContent = t('cropOffsetLabel');
      const offRange = document.createElement('input');
      offRange.type = 'range';
      offRange.min = '0';
      offRange.max = '100';
      offRange.step = '2';
      offRange.value = String(f.offsetY);
      offRange.setAttribute('aria-label', t('cropOffsetLabel'));
      offRange.addEventListener('input', () => {
        f.offsetY = Number(offRange.value);
        computeCanvas();
      });
      offWrap.append(offLabel, offRange);
      actions.append(offWrap);
    }

    const btns = document.createElement('div');
    btns.className = 'frame-btns';

    const upBtn = document.createElement('button');
    upBtn.type = 'button';
    upBtn.className = 'mini-btn';
    upBtn.textContent = '↑';
    upBtn.disabled = idx === 0;
    upBtn.setAttribute('aria-label', t('moveUp'));
    upBtn.addEventListener('click', () => {
      const tmp = stitchFrames[idx - 1];
      stitchFrames[idx - 1] = stitchFrames[idx];
      stitchFrames[idx] = tmp;
      saveState();
      renderFramesList();
      computeCanvas();
    });

    const downBtn = document.createElement('button');
    downBtn.type = 'button';
    downBtn.className = 'mini-btn';
    downBtn.textContent = '↓';
    downBtn.disabled = idx === stitchFrames.length - 1;
    downBtn.setAttribute('aria-label', t('moveDown'));
    downBtn.addEventListener('click', () => {
      const tmp = stitchFrames[idx + 1];
      stitchFrames[idx + 1] = stitchFrames[idx];
      stitchFrames[idx] = tmp;
      saveState();
      renderFramesList();
      computeCanvas();
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'mini-btn del';
    delBtn.textContent = '×';
    delBtn.setAttribute('aria-label', t('removeFrame'));
    delBtn.addEventListener('click', () => {
      const snapshot = stitchFrames.slice();
      stitchFrames.splice(idx, 1);
      saveState();
      renderFramesList();
      computeCanvas();
      showToast(t('frameRemoved'), () => {
        stitchFrames = snapshot;
        saveState();
        renderFramesList();
        computeCanvas();
      });
    });

    btns.append(upBtn, downBtn, delBtn);
    actions.append(btns);
    body.append(input, actions);
    item.append(thumbWrap, body);
    list.append(item);
  });
}

function syncControls() {
  const isStitch = state.mode === 'stitch';
  el('modeStitch').classList.toggle('active', isStitch);
  el('modeStitch').setAttribute('aria-selected', String(isStitch));
  el('modeMeme').classList.toggle('active', !isStitch);
  el('modeMeme').setAttribute('aria-selected', String(!isStitch));
  el('stitchPanel').hidden = !isStitch;
  el('memePanel').hidden = isStitch;

  el('imageInput').multiple = isStitch;
  el('uploadLabel').textContent = isStitch ? t('addImages') : t('replacePhoto');
  el('sourceBadge').textContent = (isStitch ? stitchFrames.every(f => f.isSample) : (memeFrame?.isSample !== false))
    ? t('sampleBadge')
    : t('customBadge');

  el('bandHeight').value = String(state.bandHeight);
  el('bandHeightOut').textContent = state.bandHeight + '%';
  el('frameGap').value = String(state.frameGap);
  el('frameGapOut').textContent = state.frameGap + ' px';

  el('memeTop').value = state.memeTop;
  el('memeBottom').value = state.memeBottom;
  el('memeTop').placeholder = t('topPlaceholder');
  el('memeBottom').placeholder = t('bottomPlaceholder');

  for (const btn of el('layoutChips').querySelectorAll('button')) {
    btn.classList.toggle('active', btn.dataset.layout === state.layout);
  }
  for (const btn of el('aspectChips').querySelectorAll('button')) {
    btn.classList.toggle('active', btn.dataset.aspect === state.aspect);
  }
  for (const btn of el('presetChips').querySelectorAll('button')) {
    btn.classList.toggle('active', btn.dataset.preset === state.preset);
  }

  el('fontSelect').value = state.font;
  el('alignSelect').value = state.align;
  el('fontSize').value = String(state.fontSize);
  el('fontSizeOut').textContent = state.fontSize + ' px';
  el('strokeWidth').value = String(state.strokeWidth);
  el('strokeWidthOut').textContent = state.strokeWidth + ' px';
  el('marginY').value = String(state.marginY);
  el('marginYOut').textContent = state.marginY + '%';
  el('exportWidth').value = String(state.exportWidth);
  el('exportFormat').value = state.exportFormat;
  el('textColor').value = state.textColor;
  el('strokeColor').value = state.strokeColor;
  el('uppercaseToggle').checked = state.uppercase;

  const expSpan = el('exportBtn').querySelector('span');
  if (expSpan) expSpan.textContent = state.exportFormat === 'jpeg' ? t('exportJpg') : t('exportPng');
}

function renderAll() {
  syncControls();
  if (state.mode === 'stitch') renderFramesList();
  computeCanvas();
}

// ---------- Top-layer Toast + Undo (R098/R099) ----------
function hideToast() {
  const toast = el('toast');
  if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
  undoSnapshot = null;
  el('toastUndo').hidden = true;
  if (typeof toast.hidePopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
  }
  toast.classList.remove('show');
}

function showToast(text, onUndo) {
  const toast = el('toast');
  if (toastTimer) clearTimeout(toastTimer);
  el('toastText').textContent = text;
  const undoBtn = el('toastUndo');
  if (typeof onUndo === 'function') {
    undoSnapshot = onUndo;
    undoBtn.hidden = false;
  } else {
    undoSnapshot = null;
    undoBtn.hidden = true;
  }
  if (typeof toast.showPopover === 'function') {
    try { if (!toast.matches(':popover-open')) toast.showPopover(); } catch { toast.classList.add('show'); }
  } else {
    toast.classList.add('show');
  }
  toastTimer = setTimeout(hideToast, undoSnapshot ? 4500 : 1900);
}

// ---------- Language Handling ----------
function resolveInitialLang() {
  const params = new URLSearchParams(location.search);
  const urlLang = params.get('lang');
  if (urlLang && Object.hasOwn(messages, matchLanguage(urlLang) || '')) {
    return matchLanguage(urlLang);
  }
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved && Object.hasOwn(messages, saved)) return saved;
  } catch {}
  return detectLanguage(navigator.languages, navigator.language);
}

function applyLanguage(lang) {
  const resolved = Object.hasOwn(messages, lang) ? lang : 'en';
  document.documentElement.lang = resolved;
  document.documentElement.dir = resolved === 'ar' ? 'rtl' : 'ltr';
  document.title = t('appName');
  el('appTitle').textContent = t('appName');
  const verEl = el('version');
  if (verEl) verEl.textContent = (typeof RELEASE === 'string' ? RELEASE : 'v001') + ' · Beta';

  for (const node of document.querySelectorAll('[data-text]')) {
    node.textContent = t(node.dataset.text);
  }
  const fb = el('feedback');
  if (fb) {
    const ver = typeof RELEASE === 'string' ? RELEASE : 'v001';
    fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?app=meme-caption&v=' +
      encodeURIComponent(ver) + '&lang=' + encodeURIComponent(resolved));
  }

  // Keep untouched demo captions synced with active UI language
  if (!state.demoTouched) {
    const pack = samplePack(resolved);
    state.memeTop = pack.memeTop;
    state.memeBottom = pack.memeBottom;
    stitchFrames.forEach((f, idx) => {
      if (f.isSample && pack.stitch[idx]) f.text = pack.stitch[idx];
    });
  }
  renderAll();
}

function initLanguageMenu() {
  const select = el('language');
  select.replaceChildren();
  const autoOpt = document.createElement('option');
  autoOpt.value = 'auto';
  autoOpt.textContent = t('auto');
  select.append(autoOpt);
  for (const [code, dict] of Object.entries(messages)) {
    const opt = document.createElement('option');
    opt.value = code;
    opt.textContent = dict.name;
    select.append(opt);
  }
  try {
    const saved = localStorage.getItem(LANG_KEY);
    select.value = saved && Object.hasOwn(messages, saved) ? saved : 'auto';
  } catch {
    select.value = 'auto';
  }
  select.addEventListener('change', () => {
    const val = select.value;
    if (val === 'auto') {
      try { localStorage.removeItem(LANG_KEY); } catch {}
      applyLanguage(detectLanguage(navigator.languages, navigator.language));
    } else {
      try { localStorage.setItem(LANG_KEY, val); } catch {}
      applyLanguage(val);
    }
    autoOpt.textContent = t('auto');
  });
}

// ---------- Wire Events ----------
function wireEvents() {
  const dialog = document.querySelector('dialog');

  el('help').addEventListener('click', () => {
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  });

  el('toastUndo').addEventListener('click', () => {
    const fn = undoSnapshot;
    hideToast();
    if (fn) fn();
  });

  // Mode tabs
  el('modeStitch').addEventListener('click', () => {
    state.mode = 'stitch';
    saveState();
    renderAll();
  });
  el('modeMeme').addEventListener('click', () => {
    state.mode = 'meme';
    saveState();
    renderAll();
  });

  // Image loading
  el('uploadBtn').addEventListener('click', () => el('imageInput').click());
  el('imageInput').addEventListener('change', e => {
    if (e.target.files?.length) handleImageFiles(e.target.files);
    e.target.value = '';
  });

  el('pasteBtn').addEventListener('click', async () => {
    if (navigator.clipboard?.read) {
      try {
        const items = await navigator.clipboard.read();
        for (const item of items) {
          const imgType = item.types.find(tp => tp.startsWith('image/'));
          if (imgType) {
            const blob = await item.getType(imgType);
            await handleImageFiles([blob]);
            return;
          }
        }
        showToast(t('pasteEmpty'));
        return;
      } catch { /* fall through to keyboard hint */ }
    }
    showToast(t('pasteHint'));
  });

  document.addEventListener('paste', e => {
    const active = document.activeElement;
    if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) return;
    const files = [];
    for (const item of e.clipboardData?.items || []) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) files.push(file);
      }
    }
    if (files.length) {
      e.preventDefault();
      handleImageFiles(files);
    }
  });

  // Drag & Drop on preview stage
  const dropZone = el('dropZone');
  const dropHint = el('dropHint');
  dropZone.addEventListener('dragenter', e => {
    e.preventDefault();
    dragCounter++;
    dropZone.classList.add('drag-over');
    dropHint.hidden = false;
  });
  dropZone.addEventListener('dragover', e => e.preventDefault());
  dropZone.addEventListener('dragleave', () => {
    dragCounter = Math.max(0, dragCounter - 1);
    if (!dragCounter) {
      dropZone.classList.remove('drag-over');
      dropHint.hidden = true;
    }
  });
  dropZone.addEventListener('drop', e => {
    e.preventDefault();
    dragCounter = 0;
    dropZone.classList.remove('drag-over');
    dropHint.hidden = true;
    if (e.dataTransfer?.files?.length) handleImageFiles(e.dataTransfer.files);
  });

  el('demoBtn').addEventListener('click', () => {
    const prevStitch = stitchFrames.slice();
    const prevMeme = memeFrame;
    const prevTouched = state.demoTouched;
    const prevTop = state.memeTop;
    const prevBottom = state.memeBottom;
    state.demoTouched = false;
    loadSampleFrames();
    saveState();
    renderAll();
    showToast(t('sampleLoaded'), () => {
      stitchFrames = prevStitch;
      memeFrame = prevMeme;
      state.demoTouched = prevTouched;
      state.memeTop = prevTop;
      state.memeBottom = prevBottom;
      saveState();
      renderAll();
    });
  });

  // Primary outputs
  el('exportBtn').addEventListener('click', handleExport);
  el('copyBtn').addEventListener('click', handleCopyImage);
  el('shareBtn').addEventListener('click', handleShare);

  // Stitch sliders
  el('bandHeight').addEventListener('input', e => {
    state.bandHeight = Number(e.target.value);
    el('bandHeightOut').textContent = state.bandHeight + '%';
    saveState();
    computeCanvas();
  });
  el('frameGap').addEventListener('input', e => {
    state.frameGap = Number(e.target.value);
    el('frameGapOut').textContent = state.frameGap + ' px';
    saveState();
    computeCanvas();
  });

  // Classic Meme inputs
  el('memeTop').addEventListener('input', e => {
    state.memeTop = e.target.value;
    state.demoTouched = true;
    saveState();
    computeCanvas();
  });
  el('memeBottom').addEventListener('input', e => {
    state.memeBottom = e.target.value;
    state.demoTouched = true;
    saveState();
    computeCanvas();
  });

  for (const btn of el('layoutChips').querySelectorAll('button')) {
    btn.addEventListener('click', () => {
      state.layout = btn.dataset.layout;
      saveState();
      syncControls();
      computeCanvas();
    });
  }
  for (const btn of el('aspectChips').querySelectorAll('button')) {
    btn.addEventListener('click', () => {
      state.aspect = btn.dataset.aspect;
      saveState();
      syncControls();
      computeCanvas();
    });
  }

  // One-click style presets
  for (const btn of el('presetChips').querySelectorAll('button')) {
    btn.addEventListener('click', () => {
      const p = PRESETS[btn.dataset.preset];
      if (!p) return;
      state.preset = btn.dataset.preset;
      state.font = p.font;
      state.fontSize = p.fontSize;
      state.strokeWidth = p.strokeWidth;
      state.textColor = p.textColor;
      state.strokeColor = p.strokeColor;
      state.uppercase = p.uppercase;
      state.boxBg = p.boxBg;
      saveState();
      syncControls();
      computeCanvas();
    });
  }

  // Shared typography controls
  el('fontSelect').addEventListener('change', e => { state.font = e.target.value; saveState(); computeCanvas(); });
  el('alignSelect').addEventListener('change', e => { state.align = e.target.value; saveState(); computeCanvas(); });
  el('fontSize').addEventListener('input', e => {
    state.fontSize = Number(e.target.value);
    el('fontSizeOut').textContent = state.fontSize + ' px';
    saveState();
    computeCanvas();
  });
  el('strokeWidth').addEventListener('input', e => {
    state.strokeWidth = Number(e.target.value);
    el('strokeWidthOut').textContent = state.strokeWidth + ' px';
    saveState();
    computeCanvas();
  });
  el('marginY').addEventListener('input', e => {
    state.marginY = Number(e.target.value);
    el('marginYOut').textContent = state.marginY + '%';
    saveState();
    computeCanvas();
  });
  el('exportWidth').addEventListener('change', e => { state.exportWidth = Number(e.target.value); saveState(); computeCanvas(); });
  el('exportFormat').addEventListener('change', e => { state.exportFormat = e.target.value; saveState(); syncControls(); });
  el('textColor').addEventListener('input', e => { state.textColor = e.target.value; saveState(); computeCanvas(); });
  el('strokeColor').addEventListener('input', e => { state.strokeColor = e.target.value; saveState(); computeCanvas(); });
  el('uppercaseToggle').addEventListener('change', e => { state.uppercase = e.target.checked; saveState(); computeCanvas(); });

  // Destructive-safe Clear text with Undo (R099)
  el('clearTextBtn').addEventListener('click', () => {
    const prevTop = state.memeTop;
    const prevBottom = state.memeBottom;
    const prevTexts = stitchFrames.map(f => f.text);
    const prevTouched = state.demoTouched;
    state.demoTouched = true;
    state.memeTop = '';
    state.memeBottom = '';
    stitchFrames.forEach(f => { f.text = ''; });
    saveState();
    renderAll();
    showToast(t('textCleared'), () => {
      state.memeTop = prevTop;
      state.memeBottom = prevBottom;
      state.demoTouched = prevTouched;
      stitchFrames.forEach((f, idx) => { f.text = prevTexts[idx] ?? ''; });
      saveState();
      renderAll();
    });
  });

  // Reset settings in Help dialog
  el('resetSettingsBtn').addEventListener('click', () => {
    const prev = { ...state };
    state = defaultState();
    const pack = samplePack(getLang());
    state.memeTop = pack.memeTop;
    state.memeBottom = pack.memeBottom;
    stitchFrames.forEach((f, idx) => {
      if (f.isSample && pack.stitch[idx]) f.text = pack.stitch[idx];
    });
    saveState();
    renderAll();
    showToast(t('settingsReset'), () => {
      state = prev;
      saveState();
      renderAll();
    });
  });

  // Keyboard shortcuts (? Help, Esc close dialog)
  document.addEventListener('keydown', e => {
    const active = document.activeElement;
    const typing = active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT');
    if (e.key === '?' && !typing && !e.ctrlKey && !e.metaKey && !dialog.open) {
      e.preventDefault();
      dialog.showModal();
    } else if (e.key === 'Escape' && dialog.open) {
      dialog.close();
    }
  });
}

// ---------- Global error safety net ----------
window.addEventListener('error', () => {
  try { showToast(t('loadError')); } catch {}
});
window.addEventListener('unhandledrejection', () => {
  try { showToast(t('loadError')); } catch {}
});

// ---------- Boot ----------
function boot() {
  const initialLang = resolveInitialLang();
  document.documentElement.lang = initialLang;
  document.documentElement.dir = initialLang === 'ar' ? 'rtl' : 'ltr';
  loadSampleFrames();
  initLanguageMenu();
  wireEvents();
  applyLanguage(initialLang);
}

boot();

;(() => {
  const b = typeof document !== 'undefined' && document.getElementById('helpShareApp');
  if (!b || b.dataset.boundShareApp) return;
  b.dataset.boundShareApp = '1';
  b.addEventListener('click', async () => {
    const u = (location.protocol === 'http:' || location.protocol === 'https:') ? (location.origin + location.pathname) : location.href;
    const title = document.title || '';
    try {
      if (navigator.share) { await navigator.share({ title, url: u }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(u); } catch { window.prompt('URL', u); }
  });
})();
