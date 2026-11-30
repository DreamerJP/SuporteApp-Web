/* ════════════════════════════════════════════════════════════════════
   COSMIC SNAKE · Game engine + UI controller
══════════════════════════════════════════════════════════════════════ */

"use strict";

/* ═══════════════════════════════════════════════════════════════
   CONFIG
═══════════════════════════════════════════════════════════════ */
const CFG = {
  cols: 20,
  rows: 20,
  gridSize: 30,          // reajustado em resize()
  starCount: 220,
  nebulaeCount: 5,
  baseSpeed: 105,        // ms por move
  colors: { accent: "#00ffcc", gold: "#ffd700", danger: "#e94560" },
};

/* ═══════════════════════════════════════════════════════════════
   CANVAS SETUP
═══════════════════════════════════════════════════════════════ */
const bgCanvas  = document.getElementById("bg-canvas");
const bgCtx     = bgCanvas.getContext("2d");
const canvas    = document.getElementById("game-canvas");
const ctx       = canvas.getContext("2d");
let W, H, boardX, boardY, boardW, boardH;
let isMobile = false;
let isTouch = false;
let starsReady = false;

function resize() {
  const dpr = window.devicePixelRatio || 1;
  W = document.documentElement.clientWidth  || window.innerWidth;
  H = document.documentElement.clientHeight || window.innerHeight;
  isMobile = W < 960;
  isTouch  = matchMedia("(pointer: coarse)").matches;
  [bgCanvas, canvas].forEach(c => {
    c.width = W * dpr; c.height = H * dpr;
    c.style.width = W + "px"; c.style.height = H + "px";
    c.getContext("2d").setTransform(dpr,0,0,dpr,0,0);
  });

  const reservedH = isMobile ? 180 : 140;
  const byW = Math.floor((W - 48) / CFG.cols);
  const byH = Math.floor((H - reservedH) / CFG.rows);
  
  CFG.gridSize = Math.max(14, Math.min(byW, byH, isMobile ? 28 : 30));

  boardW = CFG.cols * CFG.gridSize;
  boardH = CFG.rows * CFG.gridSize;
  boardX = (W - boardW) / 2;
  
  const minY = 90;
  boardY = Math.max(minY, (H - boardH) / 2);

  // Redistribute stars & nebulae when the board area changes
  if (starsReady) {
    stars.forEach(s => s.reset());
    buildNebulae();
  }

  positionHud();
  try { if (Game.playing) UI.repositionHelper(); } catch(e) {}
}

function positionHud() {
  const sp = document.getElementById("score-panel");
  const bb = document.getElementById("boost-bar");
  // Score panel top-center (fixed CSS handles this)
  // Boost bar bottom-center
  bb.style.bottom = isMobile ? "80px" : "28px";
}

window.addEventListener("resize", resize);
resize();

/* ═══════════════════════════════════════════════════════════════
   ASSETS
═══════════════════════════════════════════════════════════════ */
const SKIN_COUNT = 6;

const Assets = {
  parts: {},
  planets: Array.from({length:7}, () => new Image()),
  effects: { speed: new Image(), immortal: new Image(), score: new Image() },
  // Audio is lazily wired in load(), see below
  audio: {
    eat: null, boost: null, gameover: null, victory: null,
    start: null, select: null, immortal: null, bonus: null,
  },
  load() {
    const audioMap = {
      eat:      "eat.mp3",
      boost:    "boost.mp3",
      gameover: "gameover.mp3",
      victory:  "victory.mp3",
      start:    "start.mp3",
      select:   "select.mp3",
      immortal: "shield.mp3",
      bonus:    "coin.mp3",
    };
    for (const k in audioMap) {
      const a = new Audio(`assets/SnakeAssets/Audio/${audioMap[k]}`);
      a.addEventListener('error', () => { this.audio[k] = { play: () => Promise.resolve(), currentTime: 0 }; });
      this.audio[k] = a;
    }
    this.planets.forEach((img, i) => { img.src = `assets/SnakeAssets/Imagens/planet_${i}.png`; });
    const effectFiles = { speed: "turbo", immortal: "escudo", score: "pontos" };
    for (const k in effectFiles) this.effects[k].src = `assets/SnakeAssets/Imagens/efeito_${effectFiles[k]}.png`;
    for (let i = 0; i < SKIN_COUNT; i++) this.loadParts(i, `skin${i}`);
  },
  loadParts(index, name) {
    const load = part => new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = `assets/SnakeAssets/Imagens/${name}_${part}.png`;
    });
    Promise.all(["cabeca", "corpo", "rabo"].map(load)).then(([head, body, tail]) => {
      const parts = { head, body, tail, geo: partGeometry(head, body, tail) };
      parts.preview = partsPreview(parts);
      this.parts[index] = parts;
      UI.buildSkinGrids();
    }).catch(() => {});
  },
};

/* ═══════════════════════════════════════════════════════════════
   PARTICLES
═══════════════════════════════════════════════════════════════ */
class Particle {
  constructor(x, y, color, opts={}) {
    this.x = x; this.y = y;
    const speed = opts.speed || 5;
    const angle = Math.random() * Math.PI * 2;
    this.vx = Math.cos(angle) * speed * (0.5 + Math.random());
    this.vy = Math.sin(angle) * speed * (0.5 + Math.random());
    this.alpha = 1;
    this.color = color;
    this.size = opts.size || (Math.random() * 2.5 + 1);
    this.decay = opts.decay || 0.018;
    this.gravity = opts.gravity || 0.05;
  }
  update(dt) {
    const s = dt / 16.67;
    this.x += this.vx * s; this.y += this.vy * s;
    this.vy += this.gravity * s;
    this.vx *= 0.985; this.vy *= 0.985;
    this.alpha -= this.decay * s;
  }
  draw(ctx) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, this.alpha);
    ctx.fillStyle = this.color;
    if (this.alpha > 0.4) { ctx.shadowBlur = 5; ctx.shadowColor = this.color; }
    ctx.beginPath(); ctx.arc(this.x, this.y, this.size, 0, Math.PI*2); ctx.fill();
    ctx.restore();
  }
}

/* ═══════════════════════════════════════════════════════════════
   STARS & NEBULAE (background scene)
═══════════════════════════════════════════════════════════════ */
class Star {
  constructor() { this.reset(); }
  reset() {
    this.x = Math.random() * (CFG.cols * CFG.gridSize);
    this.y = Math.random() * (CFG.rows * CFG.gridSize);
    this.size = Math.random() * 1.5;
    this.baseOpacity = 0.2 + Math.random() * 0.6;
    this.opacity = this.baseOpacity;
    this.twinkling = false;
    this.twinkleFactor = 0;
    this.twinkleSpeed = 0;
    this.nextTwinkleMs = (Math.random() * 200) * 16.67;
  }
  update(dt) {
    if (this.twinkling) {
      this.twinkleFactor += this.twinkleSpeed * (dt / 16.67);
      this.opacity = this.baseOpacity + Math.sin(this.twinkleFactor) * 1.0;
      if (this.twinkleFactor > Math.PI) {
        this.twinkling = false;
        this.opacity = this.baseOpacity;
        this.nextTwinkleMs = (Math.random() * 300 + 200) * 16.67;
      }
    } else {
      this.nextTwinkleMs -= dt;
      if (this.nextTwinkleMs <= 0) {
        if (Math.random() > 0.95) {
          this.twinkling = true;
          this.twinkleFactor = 0;
          this.twinkleSpeed = 0.02 + Math.random() * 0.05;
        } else {
          this.nextTwinkleMs = (Math.random() * 50 + 30) * 16.67;
        }
      }
    }
  }
  draw(ctx) {
    ctx.fillStyle = `rgba(255,255,255,${Math.abs(this.opacity)})`;
    ctx.beginPath(); ctx.arc(this.x, this.y, this.size, 0, Math.PI*2); ctx.fill();
  }
}

const stars = Array.from({length: CFG.starCount}, () => new Star());

// Nebulae blobs pre-rendered into offscreen canvas
const nebulaCanvas = document.createElement("canvas");
const nebulaCtx    = nebulaCanvas.getContext("2d");
function buildNebulae() {
  nebulaCanvas.width  = CFG.cols * CFG.gridSize;
  nebulaCanvas.height = CFG.rows * CFG.gridSize;
  nebulaCtx.clearRect(0, 0, nebulaCanvas.width, nebulaCanvas.height);
  const palettes = [
    ["rgba(0,80,160,0.06)","rgba(0,40,100,0.04)"],
    ["rgba(80,0,120,0.05)","rgba(40,0,80,0.03)"],
    ["rgba(0,100,80,0.05)","rgba(0,60,50,0.03)"],
  ];
  for (let i = 0; i < CFG.nebulaeCount; i++) {
    const cx = Math.random() * nebulaCanvas.width;
    const cy = Math.random() * nebulaCanvas.height;
    const r  = 60 + Math.random() * 140;
    const pal = palettes[i % palettes.length];
    const grd = nebulaCtx.createRadialGradient(cx, cy, 0, cx, cy, r);
    grd.addColorStop(0, pal[0]);
    grd.addColorStop(1, "transparent");
    nebulaCtx.fillStyle = grd;
    nebulaCtx.beginPath(); nebulaCtx.ellipse(cx, cy, r, r*0.65, Math.random()*Math.PI, 0, Math.PI*2); nebulaCtx.fill();
  }
}
buildNebulae();
starsReady = true;

function drawBackground(dt) {
  bgCtx.clearRect(0, 0, W, H);
  bgCtx.save();
  bgCtx.translate(boardX, boardY);
  // nebulae
  bgCtx.drawImage(nebulaCanvas, 0, 0);
  // stars (original twinkle system)
  stars.forEach(s => { s.update(dt); s.draw(bgCtx); });
  bgCtx.shadowBlur = 4;
  bgCtx.shadowColor = 'rgba(0,255,204,0.35)';
  bgCtx.strokeStyle = 'rgba(0,255,204,0.55)';
  bgCtx.lineWidth = 1;
  bgCtx.strokeRect(0.5, 0.5, boardW - 1, boardH - 1);
  bgCtx.shadowBlur = 0;
  // corner brackets
  bgCtx.strokeStyle = 'rgba(0,255,204,0.9)';
  bgCtx.lineWidth = 2;
  const c = 14;
  [[0,0,1,1],[boardW,0,-1,1],[0,boardH,1,-1],[boardW,boardH,-1,-1]].forEach(([x,y,sx,sy])=>{
    bgCtx.beginPath();
    bgCtx.moveTo(x, y + c*sy);
    bgCtx.lineTo(x, y);
    bgCtx.lineTo(x + c*sx, y);
    bgCtx.stroke();
  });
  bgCtx.restore();
}

/* ═══════════════════════════════════════════════════════════════
   PLANET & BOOST objects
═══════════════════════════════════════════════════════════════ */
const PLANET_COLS = [
  "rgba(0,150,255,0.35)", "rgba(255,100,0,0.35)", "rgba(100,255,150,0.35)",
  "rgba(200,150,255,0.35)", "rgba(255,200,0,0.35)", "rgba(0,255,255,0.35)", "rgba(255,80,200,0.35)"
];
const BOOST_COLORS = { speed:"#00dcff", immortal:"#ffd700", score:"#ff66cc" };

class Planet {
  constructor(x, y, type) {
    this.x = x; this.y = y; this.type = type;
    this.rot = Math.random() * Math.PI * 2;
    this.rotSpeed = (Math.random() - 0.5) * 0.003;
    this.pulsePhase = Math.random() * Math.PI * 2;
    /* no rings */
  }
  update() {
    this.rot += this.rotSpeed;
    this.pulsePhase += 0.025;
  }
  draw(ctx) {
    const cx = boardX + this.x * CFG.gridSize + CFG.gridSize/2;
    const cy = boardY + this.y * CFG.gridSize + CFG.gridSize/2;
    const baseR = CFG.gridSize / 2 - 2;
    const r  = baseR + Math.sin(this.pulsePhase) * 1.5;
    const img = Assets.planets[this.type % Assets.planets.length];
    const baseCol = PLANET_COLS[this.type % PLANET_COLS.length];
    const solidCol = baseCol.replace(/[\d.]+\)$/, '0.95)');
    const midCol   = baseCol.replace(/[\d.]+\)$/, '0.55)');
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.rot);
    ctx.shadowColor = baseCol;
    ctx.shadowBlur = 16;
    if (img && img.complete && img.naturalWidth) {
      ctx.drawImage(img, -r, -r, r*2, r*2);
    } else {
      // procedural orb: rim light + atmosphere
      const g = ctx.createRadialGradient(-r*0.35, -r*0.35, 0, 0, 0, r*1.1);
      g.addColorStop(0,   '#ffffff');
      g.addColorStop(0.15, solidCol);
      g.addColorStop(0.7,  midCol);
      g.addColorStop(1,    baseCol);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0,0,r,0,Math.PI*2); ctx.fill();
      // atmosphere rim
      ctx.shadowBlur = 0;
      ctx.lineWidth = 1;
      ctx.strokeStyle = baseCol.replace(/[\d.]+\)$/, '0.4)');
      ctx.beginPath(); ctx.arc(0,0,r*1.05,0,Math.PI*2); ctx.stroke();
    }
    ctx.restore();
  }
}

class Boost {
  constructor(x, y, type) {
    this.x = x; this.y = y; this.type = type;
    this.lifetime = 8000;
    this.maxLife  = 8000;
    this.phase    = 0;
  }
  update(dt) {
    this.lifetime -= dt;
    this.phase += 0.06 * (dt/16.67);
  }
  draw(ctx) {
    const img = Assets.effects[this.type];
    if (this.lifetime <= 0 || !img.complete || !img.naturalWidth) return;
    const cx = boardX + this.x * CFG.gridSize + CFG.gridSize/2;
    const cy = boardY + this.y * CFG.gridSize + CFG.gridSize/2;
    const size = CFG.gridSize * (1 + Math.sin(this.phase) * 0.08);
    ctx.save();
    ctx.globalAlpha = Math.min(1, this.lifetime / 1500);
    ctx.shadowColor = BOOST_COLORS[this.type];
    ctx.shadowBlur  = 16;
    ctx.drawImage(img, cx - size/2, cy - size/2, size, size);
    ctx.restore();
  }
}

/* ═══════════════════════════════════════════════════════════════
   SNAKE BODY PATH
═══════════════════════════════════════════════════════════════ */
const SNAKE_BODY_WIDTH = 0.8;   // largura visível do corpo, em casas
const SLICE_OVERLAP    = 2.5;   // px que cada trecho avança sobre o seguinte, para fechar a borda de fora das curvas

function wrapStep(a, b) {
  let dx = b.x - a.x, dy = b.y - a.y;
  if (dx >  1) dx -= CFG.cols; else if (dx < -1) dx += CFG.cols;
  if (dy >  1) dy -= CFG.rows; else if (dy < -1) dy += CFG.rows;
  return { x: dx, y: dy };
}

// Linha do corpo da cabeça ao rabo, em pixels, partida onde atravessa a borda do tabuleiro
function bodyPieces(snake, prev, progress) {
  const n = snake.length;
  const head = snake[0];
  const d0 = prev[0] ? wrapStep(prev[0], head) : { x: 0, y: 0 };
  let u = head.x + 0.5, v = head.y + 0.5;
  const chain = [{ u: u - d0.x*(1-progress), v: v - d0.y*(1-progress) }];
  for (let i = 1; i < n; i++) {
    const d = wrapStep(snake[i-1], snake[i]);
    u += d.x; v += d.y;
    chain.push({ u, v });
  }
  const oldTail = prev.length >= n ? prev[n-1] : null;
  if (oldTail) {
    const d = wrapStep(snake[n-1], oldTail);
    chain.push({ u: u + d.x*(1-progress), v: v + d.y*(1-progress) });
  }

  const g = CFG.gridSize;
  const toPx = (lu, lv) => ({ x: boardX + lu*g, y: boardY + lv*g });
  let ou = Math.floor(chain[0].u / CFG.cols) * CFG.cols;
  let ov = Math.floor(chain[0].v / CFG.rows) * CFG.rows;
  const pieces = [];
  let piece = [toPx(chain[0].u - ou, chain[0].v - ov)];
  for (let i = 1; i < chain.length; i++) {
    const a = chain[i-1], b = chain[i];
    let lu = b.u - ou, lv = b.v - ov;
    const su = lu < 0 ? -CFG.cols : lu > CFG.cols ? CFG.cols : 0;
    const sv = lv < 0 ? -CFG.rows : lv > CFG.rows ? CFG.rows : 0;
    if (su || sv) {
      const eu = su ? (su > 0 ? CFG.cols : 0) : a.u - ou;
      const ev = sv ? (sv > 0 ? CFG.rows : 0) : a.v - ov;
      piece.push(toPx(eu, ev));
      pieces.push(piece);
      ou += su; ov += sv;
      piece = [toPx(eu - su, ev - sv)];
      lu = b.u - ou; lv = b.v - ov;
    }
    piece.push(toPx(lu, lv));
  }
  pieces.push(piece);
  return pieces;
}

function roundCorners(pts, r) {
  const p = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const q = p[p.length-1];
    if (Math.hypot(pts[i].x - q.x, pts[i].y - q.y) > 0.01) p.push(pts[i]);
  }
  const out = [p[0]];
  for (let i = 1; i < p.length - 1; i++) {
    const a = p[i-1], b = p[i], c = p[i+1];
    const l1 = Math.hypot(b.x - a.x, b.y - a.y), l2 = Math.hypot(c.x - b.x, c.y - b.y);
    const ux = (b.x - a.x)/l1, uy = (b.y - a.y)/l1, wx = (c.x - b.x)/l2, wy = (c.y - b.y)/l2;
    if (Math.abs(ux*wy - uy*wx) < 1e-6) { out.push(b); continue; }
    const rr = Math.min(r, l1, l2);
    const s = { x: b.x - ux*rr, y: b.y - uy*rr }, e = { x: b.x + wx*rr, y: b.y + wy*rr };
    // Um trecho a cada ~1,5 px de curva: com trechos longos a borda de fora da curva abre frestas entre as fatias
    const n = Math.max(8, Math.ceil(rr * Math.PI/2 / 1.5));
    for (let k = 0; k <= n; k++) {
      const t = k/n, mt = 1 - t;
      out.push({ x: mt*mt*s.x + 2*mt*t*b.x + t*t*e.x, y: mt*mt*s.y + 2*mt*t*b.y + t*t*e.y });
    }
  }
  if (p.length > 1) out.push(p[p.length-1]);
  return out;
}

function pathLength(p) {
  let len = 0;
  for (let i = 1; i < p.length; i++) len += Math.hypot(p[i].x - p[i-1].x, p[i].y - p[i-1].y);
  return len;
}

// Chama fn para cada trecho reto do corpo, da cabeça ao rabo; `ang` leva o eixo y local para o rabo
function forEachSegment(pieces, fn) {
  let s = 0;
  for (const p of pieces) {
    for (let i = 1; i < p.length; i++) {
      const a = p[i-1], b = p[i];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      if (!len) continue;
      const dx = (b.x - a.x)/len, dy = (b.y - a.y)/len;
      fn(a.x, a.y, dx, dy, Math.atan2(-dx, dy), s, len);
      s += len;
    }
  }
}

// Monta o caminho só até `maxLen` px a partir da cabeça, deslocado `dx` px na horizontal
function tracePieces(pieces, maxLen, dx) {
  ctx.beginPath();
  let s = 0;
  for (const p of pieces) {
    ctx.moveTo(p[0].x + dx, p[0].y);
    for (let i = 1; i < p.length; i++) {
      const a = p[i-1], b = p[i];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      if (s + len >= maxLen) {
        const t = len ? (maxLen - s)/len : 0;
        ctx.lineTo(a.x + (b.x - a.x)*t + dx, a.y + (b.y - a.y)*t);
        return;
      }
      ctx.lineTo(b.x + dx, b.y);
      s += len;
    }
  }
}

// Reduz pela metade a cada passo: reduzir de uma vez só serrilha a imagem
function scaledCopy(img, sy, sh, dw, dh) {
  let src = img, x = 0, y = sy, w = img.naturalWidth || img.width, h = sh;
  while (w/2 >= dw && h/2 >= dh) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w/2)); c.height = Math.max(1, Math.round(h/2));
    c.getContext("2d").drawImage(src, x, y, w, h, 0, 0, c.width, c.height);
    src = c; x = 0; y = 0; w = c.width; h = c.height;
  }
  const out = document.createElement("canvas");
  out.width = Math.max(1, Math.round(dw)); out.height = Math.max(1, Math.round(dh));
  const octx = out.getContext("2d");
  octx.imageSmoothingQuality = "high";
  octx.drawImage(src, x, y, w, h, 0, 0, out.width, out.height);
  return out;
}

// Linhas preenchidas de uma imagem: extensão horizontal e brilho na coluna central
function measureImage(img) {
  const w = img.naturalWidth, h = img.naturalHeight;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const cx = c.getContext("2d", { willReadFrequently: true });
  cx.drawImage(img, 0, 0);
  const d = cx.getImageData(0, 0, w, h).data;
  const opaque = (x, y) => d[(y*w + x)*4 + 3] > 128;
  const dark   = (x, y) => { const i = (y*w + x)*4; return (d[i] + d[i+1] + d[i+2]) / 3 < 40; };
  const widthAt = y => {
    let l = -1, r = -1;
    for (let x = 0; x < w; x++) if (opaque(x, y)) { if (l < 0) l = x; r = x; }
    return l < 0 ? 0 : r - l + 1;
  };
  const mid = w >> 1;
  // Topo e base do recheio na coluna central, pulando o contorno escuro
  let top = 0;
  while (top < h && !opaque(mid, top)) top++;
  while (top < h && dark(mid, top)) top++;
  let bottom = h - 1;
  while (bottom > 0 && !opaque(mid, bottom)) bottom--;
  while (bottom > 0 && dark(mid, bottom)) bottom--;
  const topAt = x => { let y = 0; while (y < h && !opaque(x, y)) y++; return y; };
  let firstRow = 0; while (firstRow < h - 1 && !widthAt(firstRow)) firstRow++;
  let lastRow = h - 1; while (lastRow > firstRow && !widthAt(lastRow)) lastRow--;
  return { w, h, d, widthAt, topAt, top, bottom, firstRow, lastRow };
}

// Distância em que o desenho de uma coluna de corpo se repete, medida numa cópia reduzida
function repeatLength(m) {
  const k = 4, W = Math.floor(m.w / k), H = Math.floor(m.h / k);
  const c = document.createElement("canvas");
  c.width = m.w; c.height = m.h;
  c.getContext("2d").putImageData(new ImageData(m.d, m.w, m.h), 0, 0);
  const s = document.createElement("canvas");
  s.width = W; s.height = H;
  const sctx = s.getContext("2d", { willReadFrequently: true });
  sctx.imageSmoothingQuality = "high";
  sctx.drawImage(c, 0, 0, W, H);
  const p = sctx.getImageData(0, 0, W, H).data;
  const y0 = Math.ceil(m.firstRow / k), y1 = Math.floor(m.lastRow / k);
  let l = W, r = 0;
  for (let y = y0; y <= y1; y++) for (let x = 0; x < W; x++) if (p[(y*W + x)*4 + 3] > 128) { if (x < l) l = x; if (x > r) r = x; }
  const rowDiff = (ya, yb) => {
    let t = 0, n = 0;
    for (let x = l; x <= r; x += 2, n++) {
      const a = (ya*W + x)*4, b = (yb*W + x)*4;
      t += Math.abs(p[a]-p[b]) + Math.abs(p[a+1]-p[b+1]) + Math.abs(p[a+2]-p[b+2]) + Math.abs(p[a+3]-p[b+3]);
    }
    return t / n;
  };
  const span = y1 - y0;
  let best = span, bestDiff = Infinity;
  for (let P = Math.floor(span*0.12); P <= Math.floor(span*0.9); P++) {
    let t = 0, n = 0;
    for (let y = y0 + 2; y < y1 - P - 2; y++, n++) t += rowDiff(y, y + P);
    if (n >= 8 && t/n < bestDiff) { bestDiff = t/n; best = P; }
  }
  const start = y0 + Math.floor((span - best) / 2);
  return { top: start * k, bottom: (start + best) * k };
}

function partGeometry(head, body, tail) {
  const mh = measureImage(head), mb = measureImage(body), mt = measureImage(tail);

  // Cabeça: a linha mais larga na metade de cima; o pescoço é o primeiro estreitamento abaixo dela
  const headH = mh.lastRow - mh.firstRow;
  let cheekY = mh.firstRow, cheekW = 0;
  for (let y = mh.firstRow; y < mh.firstRow + headH/2; y++) {
    const wy = mh.widthAt(y);
    if (wy > cheekW) { cheekW = wy; cheekY = y; }
  }
  let neckY = cheekY, neckW = cheekW;
  for (let y = cheekY; y <= mh.lastRow; y++) {
    const wy = mh.widthAt(y);
    if (wy && wy < neckW) { neckW = wy; neckY = y; }
    else if (wy > neckW * 1.03 && y > neckY + headH*0.02) break;
  }

  // Corpo desenhado como anel tem a borda de cima côncava e contorno: usa o recheio entre os contornos.
  // Corpo desenhado como coluna cortada reta: usa um trecho do tamanho exato da repetição do desenho.
  const mid = mb.w >> 1;
  let sideTop = mb.h;
  for (let x = Math.floor(mb.w*0.35); x < mb.w*0.65; x++) sideTop = Math.min(sideTop, mb.topAt(x));
  const isRing = mb.topAt(mid) - sideTop > mb.h * 0.02;
  const band = isRing ? { top: mb.top, bottom: mb.bottom } : repeatLength(mb);
  const widths = [];
  for (let y = band.top; y < band.bottom; y += 4) widths.push(mb.widthAt(y));
  widths.sort((a, b) => a - b);

  return {
    head: { neckY, neckW, cheekY },
    body: { top: band.top, bottom: band.bottom, visibleW: widths[widths.length >> 1] },
    tail: { top: mt.top, bottom: mt.bottom },
  };
}

const partCache = new Map();
function partTextures(parts, bodyW, scale) {
  const key = `${Math.round(bodyW*scale)}`;
  const cached = partCache.get(parts);
  if (cached && cached.key === key) return cached;
  const { head, body, tail, geo } = parts;
  const sb = bodyW / geo.body.visibleW;
  const sh = bodyW / geo.head.neckW;
  const bodyRows = geo.body.bottom - geo.body.top;
  const tailRows = geo.tail.bottom - geo.tail.top;
  // O anel ganha no fim uma cópia do seu começo: a fatia que cruza a emenda entre dois anéis não fica cortada
  const ring = scaledCopy(body, geo.body.top, bodyRows, body.naturalWidth*sb*scale, bodyRows*sb*scale);
  const pad  = Math.ceil((SLICE_OVERLAP + 1) * scale);
  const bodyTex = document.createElement("canvas");
  bodyTex.width = ring.width; bodyTex.height = ring.height + pad;
  bodyTex.getContext("2d").drawImage(ring, 0, 0);
  bodyTex.getContext("2d").drawImage(ring, 0, 0, ring.width, pad, 0, ring.height, ring.width, pad);
  // O pescoço some aos poucos sobre o corpo, que passa por baixo da cabeça: sem isso o recorte vira uma faixa reta
  const headTex = scaledCopy(head, 0, geo.head.neckY, head.naturalWidth*sh*scale, geo.head.neckY*sh*scale);
  const fadeFrom = (geo.head.neckY - (geo.head.neckY - geo.head.cheekY) * 0.45) / geo.head.neckY * headTex.height;
  const hctx = headTex.getContext("2d");
  const fade = hctx.createLinearGradient(0, fadeFrom, 0, headTex.height);
  fade.addColorStop(0, "rgba(0,0,0,0)");
  fade.addColorStop(1, "rgba(0,0,0,1)");
  hctx.globalCompositeOperation = "destination-out";
  hctx.fillStyle = fade;
  hctx.fillRect(0, fadeFrom, headTex.width, headTex.height - fadeFrom);
  const tex = {
    key,
    body: bodyTex,
    bodyRows: ring.height,
    tail: scaledCopy(tail, geo.tail.top, tailRows, tail.naturalWidth*sb*scale, tailRows*sb*scale),
    head: headTex,
    ringLen: bodyRows * sb,
    tailLen: tailRows * sb,
    headAnchor: geo.head.cheekY * sh,
  };
  partCache.set(parts, tex);
  return tex;
}

// Cabeça, dois anéis e rabo empilhados, para o cartão de escolha da skin
function partsPreview(parts) {
  const { head, body, tail, geo } = parts;
  const unit = 60;
  const sh = unit / geo.head.neckW, sb = unit / geo.body.visibleW;
  const headH = geo.head.neckY * sh;
  const ringH = (geo.body.bottom - geo.body.top) * sb;
  const tailH = (geo.tail.bottom - geo.tail.top) * sb;
  const c = document.createElement("canvas");
  c.width = Math.ceil(head.naturalWidth * sh);
  c.height = Math.ceil(headH + ringH*2 + tailH);
  const p = c.getContext("2d");
  p.imageSmoothingQuality = "high";
  const cx = c.width / 2;
  let y = headH;
  for (let i = 0; i < 2; i++) {
    p.drawImage(body, 0, geo.body.top, body.naturalWidth, geo.body.bottom - geo.body.top, cx - body.naturalWidth*sb/2, y, body.naturalWidth*sb, ringH);
    y += ringH;
  }
  p.drawImage(tail, 0, geo.tail.top, tail.naturalWidth, geo.tail.bottom - geo.tail.top, cx - tail.naturalWidth*sb/2, y, tail.naturalWidth*sb, tailH);
  p.drawImage(head, 0, 0, head.naturalWidth, geo.head.neckY, cx - head.naturalWidth*sh/2, 0, head.naturalWidth*sh, headH);
  return c.toDataURL();
}

/* ═══════════════════════════════════════════════════════════════
   GAME STATE
═══════════════════════════════════════════════════════════════ */
const Game = {
  snake: [],
  prevSnake: [],
  direction: {x:1,y:0},
  inputQueue: [],
  planets: [],
  boosts: [],
  particles: [],
  score: 0,
  planetsEaten: 0,
  maxLen: 3,
  startTime: 0,

  over: false, playing: false, paused: false,
  isChampion: false,
  highScores: [],

  timeSinceMove: 0,
  moveInterval: CFG.baseSpeed,
  activeBoosts: { speed:0, immortal:0, speedMax:5000, immortalMax:10000 },

  controlMode: localStorage.getItem("snake_control_mode") || "joystick",
  skinIndex: parseInt(localStorage.getItem("snake_selected_skin")) || 0,

  addInput(d) {
    const last = this.inputQueue.length ? this.inputQueue.at(-1) : this.direction;
    if (d.x === last.x && d.y === last.y) return;
    if (d.x && last.x) return;
    if (d.y && last.y) return;
    if (this.inputQueue.length < 2) this.inputQueue.push(d);
  },

  freePositions() {
    const occ = new Set([
      ...this.snake.map(s=>`${s.x},${s.y}`),
      ...this.planets.map(p=>`${p.x},${p.y}`),
      ...this.boosts.map(b=>`${b.x},${b.y}`),
    ]);
    const free = [];
    for (let x=0;x<CFG.cols;x++) for(let y=0;y<CFG.rows;y++) if(!occ.has(`${x},${y}`)) free.push({x,y});
    return free;
  },
  rndPos() {
    const f = this.freePositions();
    return f.length ? f[Math.floor(Math.random()*f.length)] : null;
  },

  init() {
    this.snake   = [{x:10,y:10},{x:9,y:10},{x:8,y:10}];
    this.prevSnake = this.snake.map(s=>({...s}));
    this.direction = {x:1,y:0};
    this.inputQueue = [];
    this.planets = []; this.boosts = []; this.particles = [];
    this.score = 0; this.planetsEaten = 0; this.maxLen = 3;
    this.over = false; this.paused = false;
    this.timeSinceMove = 0; this.moveInterval = CFG.baseSpeed;
    this.activeBoosts = { speed:0, immortal:0, speedMax:5000, immortalMax:10000 };
    this.startTime = Date.now();
    for (let i=0;i<3;i++) this.spawnPlanet();
    UI.updateHUD();
    UI.hideBoosts();
    this.showMobileControls();
  },

  showMobileControls() {
    const touchLayout = isMobile || isTouch;
    document.getElementById("dpad").style.display             = (touchLayout && this.controlMode==="dpad") ? "block" : "none";
    document.getElementById("split-controls").style.display   = (touchLayout && this.controlMode==="split") ? "flex" : "none";
  },

  spawnPlanet() {
    const p = this.rndPos(); if (!p) return;
    this.planets.push(new Planet(p.x, p.y, Math.floor(Math.random()*Assets.planets.length)));
  },
  spawnBoost() {
    if (Math.random() > 0.10) return;
    const p = this.rndPos(); if (!p) return;
    const types = ["speed","immortal","score"];
    this.boosts.push(new Boost(p.x, p.y, types[Math.floor(Math.random()*3)]));
  },

  explosion(x, y, color, n=18) {
    const sx = boardX + x*CFG.gridSize + CFG.gridSize/2;
    const sy = boardY + y*CFG.gridSize + CFG.gridSize/2;
    for (let i=0;i<n;i++) this.particles.push(new Particle(sx,sy,color,{speed:6+Math.random()*4}));
  },

  update(dt) {
    if (this.over) return;
    this.planets.forEach(p=>p.update());
    this.boosts.forEach(b=>b.update(dt));
    this.particles.forEach(p=>p.update(dt));
    this.boosts = this.boosts.filter(b=>b.lifetime>0);
    this.particles = this.particles.filter(p=>p.alpha>0);

    if (!this.playing || this.paused) return;

    const hasSpeed = this.activeBoosts.speed > 0;
    const hasImmune = this.activeBoosts.immortal > 0;
    this.moveInterval = hasSpeed ? CFG.baseSpeed/2 : CFG.baseSpeed;
    if (hasSpeed)  this.activeBoosts.speed    -= dt;
    if (hasImmune) this.activeBoosts.immortal -= dt;

    UI.updateBoostUI();

    // A sobra de tempo segue para o próximo passo, assim a velocidade não depende da taxa de quadros da tela
    this.timeSinceMove += dt;
    while (this.timeSinceMove >= this.moveInterval) {
      this.timeSinceMove -= this.moveInterval;
      this.move();
      if (!this.playing) break;
    }
  },

  move() {
    this.prevSnake = this.snake.map(s=>({...s}));
    if (this.inputQueue.length) this.direction = this.inputQueue.shift();

    const head = {
      x: (this.snake[0].x + this.direction.x + CFG.cols) % CFG.cols,
      y: (this.snake[0].y + this.direction.y + CFG.rows) % CFG.rows,
    };

    const pi = this.planets.findIndex(p=>p.x===head.x && p.y===head.y);
    // Sem comer, o rabo sai da casa neste mesmo passo
    const body = pi === -1 ? this.snake.slice(0, -1) : this.snake;
    if (this.activeBoosts.immortal <= 0 && body.some(s=>s.x===head.x && s.y===head.y)) {
      this.endGame(); return;
    }

    let ate = false;

    if (pi !== -1) {
      // score scales with snake length
      const base = 100 + Math.floor(this.snake.length * 2);
      this.score += base;
      this.planetsEaten++;
      this.explosion(head.x, head.y, CFG.colors.accent);
      Sfx.play("eat");
      this.planets.splice(pi,1);
      this.spawnPlanet(); this.spawnBoost();
      ate = true;
      UI.popScore();
    }

    const bi = this.boosts.findIndex(b=>b.x===head.x && b.y===head.y);
    if (bi !== -1) {
      const b = this.boosts[bi];
      this.explosion(head.x, head.y, BOOST_COLORS[b.type], 28);
      if      (b.type==="speed")    { Sfx.play("boost");   this.activeBoosts.speed    = this.activeBoosts.speedMax; }
      else if (b.type==="immortal") { Sfx.play("immortal"); this.activeBoosts.immortal = this.activeBoosts.immortalMax; }
      else                          { Sfx.play("bonus");   this.score += 500; UI.popScore(); }
      this.boosts.splice(bi,1);
    }

    this.snake.unshift(head);
    if (!ate) this.snake.pop();
    if (this.snake.length > this.maxLen) this.maxLen = this.snake.length;

    if (this.snake.length >= CFG.cols * CFG.rows) { this.victory(); return; }
    UI.updateHUD();
  },

  togglePause() {
    if (!this.playing || this.over) return;
    this.paused = !this.paused;
    document.getElementById("pause-overlay").classList.toggle("show", this.paused);
  },

  async endGame() {
    this.over = true; this.playing = false;
    Sfx.play("gameover");
    this.explosion(this.snake[0].x, this.snake[0].y, CFG.colors.danger, 35);
    setTimeout(() => UI.showEndScreen("GAME OVER","Missão Fracassada"), 400);
  },
  async victory() {
    this.over = true; this.playing = false;
    Sfx.play("victory");
    for (let i=0;i<20;i++) setTimeout(()=>{
      const rx=Math.floor(Math.random()*CFG.cols), ry=Math.floor(Math.random()*CFG.rows);
      this.explosion(rx,ry,CFG.colors.gold,20);
    }, i*80);
    setTimeout(()=>UI.showEndScreen("VITÓRIA!","Universo Conquistado"),600);
  },

  draw() {
    ctx.clearRect(0, 0, W, H);
    this.planets.forEach(p=>p.draw(ctx));
    this.boosts.forEach(b=>b.draw(ctx));
    this.particles.forEach(p=>p.draw(ctx));
    if (!this.snake.length) return;

    const immune   = this.activeBoosts.immortal > 0;
    const speed    = this.activeBoosts.speed > 0;
    const isGold   = this.skinIndex === 4;
    const progress = this.playing ? Math.min(this.timeSinceMove / this.moveInterval, 1) : 0;

    let glowColor = "rgba(0,255,204,0.55)";
    let glowBlur  = 14;
    if (immune)  { glowColor = `rgba(255,215,0,${0.7+Math.sin(Date.now()/100)*0.3})`; glowBlur = 28; }
    else if (speed) { glowColor = "rgba(0,220,255,0.8)"; glowBlur = 22; }
    else if (isGold) { glowColor = "rgba(255,215,0,0.4)"; glowBlur = 18; }

    const parts = Assets.parts[this.skinIndex];
    if (parts) this.drawSnakeParts(parts, progress, glowColor, glowBlur);
    else       this.drawSnakeLine(progress, glowColor, glowBlur);
  },

  drawSnakeParts(parts, progress, glowColor, glowBlur) {
    const g      = CFG.gridSize;
    const scale  = ctx.getTransform().a;
    const tex    = partTextures(parts, g * SNAKE_BODY_WIDTH, scale);
    const pieces = bodyPieces(this.snake, this.prevSnake, progress).map(p => roundCorners(p, g/2));
    const total  = pieces.reduce((sum, p) => sum + pathLength(p), 0);
    const tailLen   = Math.min(tex.tailLen, total * 0.75);
    const tailStart = total - tailLen;
    const now    = Date.now();
    const pulse  = s => 1 + Math.sin(now/190 + (s/g)*0.32) * 0.05;

    ctx.save();
    ctx.lineJoin = ctx.lineCap = "round";

    // Só a sombra do traço aparece (o traço fica fora da tela): brilha sob o corpo sem pintar a linha nas frestas das curvas
    const off = 10000;
    ctx.shadowColor   = glowColor;
    ctx.shadowBlur    = glowBlur;
    ctx.shadowOffsetX = off * scale;
    ctx.strokeStyle   = "#000";
    ctx.lineWidth     = g * SNAKE_BODY_WIDTH * 0.7;
    tracePieces(pieces, tailStart + tailLen*0.4, -off);
    ctx.stroke();

    const first = pieces[0], head = first[0], from = first[1] || head;
    const headRot = Math.atan2(head.y-from.y, head.x-from.x) + Math.PI/2;
    const hw = tex.head.width / scale, hh = tex.head.height / scale;
    const drawHead = (dx, dy = 0) => {
      ctx.save();
      ctx.translate(head.x + dx, head.y + dy); ctx.rotate(headRot);
      ctx.drawImage(tex.head, -hw/2, -tex.headAnchor, hw, hh);
      ctx.restore();
    };
    // Brilho da cabeça antes do corpo, para não pintar uma faixa sobre o pescoço
    drawHead(-off);
    ctx.shadowColor = "transparent";
    ctx.shadowOffsetX = 0;

    // Corpo e cabeça recortados no tabuleiro; perto da borda a cabeça aparece também do outro lado, como o corpo
    ctx.beginPath(); ctx.rect(boardX, boardY, boardW, boardH); ctx.clip();
    const reach = Math.max(hw, hh);
    const headCopies = [[0, 0]];
    if (head.x - boardX < reach)          headCopies.push([ boardW, 0]);
    if (boardX + boardW - head.x < reach) headCopies.push([-boardW, 0]);
    if (head.y - boardY < reach)          headCopies.push([0,  boardH]);
    if (boardY + boardH - head.y < reach) headCopies.push([0, -boardH]);

    // Cada trecho reto vira um desenho só, partido onde um anel termina e onde o rabo começa
    forEachSegment(pieces, (ax, ay, dx, dy, ang, s0, len) => {
      const c = Math.cos(ang), sn = Math.sin(ang);
      const end = s0 + len;
      let s = s0;
      while (s < end - 1e-6) {
        let next, src, v, f, h;
        if (s < tailStart - 1e-6) {
          // Anel e posição dentro dele saem da mesma conta: calculados separados, o arredondamento
          // pode apontar para o anel seguinte com a posição no fim do anterior, fora da imagem
          const ring = Math.floor(s / tex.ringLen + 1e-9);
          v = Math.max(0, s - ring * tex.ringLen);
          next = Math.min(end, tailStart, (ring + 1) * tex.ringLen);
          src = tex.body; f = tex.bodyRows / tex.ringLen;
          h = next - s + SLICE_OVERLAP;
        } else {
          next = end;
          src = tex.tail; v = Math.max(0, s - tailStart); f = src.height / tailLen;
          h = Math.min(next - s + SLICE_OVERLAP, tailLen - v);
        }
        h = Math.min(h, src.height / f - v);
        if (h > 0) {
          const t = s - s0, dw = src.width / scale * pulse(s);
          ctx.setTransform(scale*c, scale*sn, -scale*sn, scale*c, scale*(ax + dx*t), scale*(ay + dy*t));
          ctx.drawImage(src, 0, v*f, src.width, h*f, -dw/2, 0, dw, h);
        }
        s = next;
      }
    });
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    headCopies.forEach(([dx, dy]) => drawHead(dx, dy));
    ctx.restore();
  },

  // Até as imagens da skin carregarem, a cobra aparece como uma linha no mesmo caminho
  drawSnakeLine(progress, glowColor, glowBlur) {
    const g = CFG.gridSize;
    ctx.save();
    ctx.beginPath(); ctx.rect(boardX, boardY, boardW, boardH); ctx.clip();
    ctx.lineJoin = ctx.lineCap = "round";
    ctx.shadowColor = glowColor;
    ctx.shadowBlur  = glowBlur;
    ctx.strokeStyle = CFG.colors.accent;
    ctx.lineWidth   = g * SNAKE_BODY_WIDTH * 0.6;
    bodyPieces(this.snake, this.prevSnake, progress).map(p => roundCorners(p, g/2)).forEach(p => {
      ctx.beginPath(); ctx.moveTo(p[0].x, p[0].y);
      for (let i = 1; i < p.length; i++) ctx.lineTo(p[i].x, p[i].y);
      ctx.stroke();
    });
    ctx.restore();
  },
};

/* ═══════════════════════════════════════════════════════════════
   AUDIO
═══════════════════════════════════════════════════════════════ */
const Sfx = {
  muted: false,
  play(key) {
    if (this.muted) return;
    const s = Assets.audio[key];
    if (s) { s.currentTime = 0; s.play().catch(()=>{}); }
  },
};

/* ═══════════════════════════════════════════════════════════════
   UI CONTROLLER
═══════════════════════════════════════════════════════════════ */
const UI = {
  currentGift: null,
  toastTimer: null,

  /* ── Screens ── */
  showScreen(id) {
    document.querySelectorAll(".screen").forEach(s=>s.classList.remove("active"));
    const s = document.getElementById(id);
    if (s) s.classList.add("active");
  },
  showView(id) {
    document.querySelectorAll(".panel-view").forEach(v=>v.classList.remove("active"));
    const v = document.getElementById(id);
    if (v) v.classList.add("active");
  },

  /* ── Toast ── */
  toast(msg, isError=false) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.remove("show","error");
    if (isError) el.classList.add("error");
    void el.offsetWidth;
    el.classList.add("show");
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(()=>el.classList.remove("show"), 4500);
  },

  /* ── Skins ── */
  buildSkinGrids() {
    const grids = ["skin-grid-main"];
    grids.forEach(gid => {
      const g = document.getElementById(gid);
      if (!g) return;
      g.innerHTML = "";
      
      g.onwheel = (e) => {
        if (e.deltaY !== 0) {
          e.preventDefault();
          g.scrollLeft += e.deltaY;
        }
      };
      const countEl = document.getElementById("skin-count");
      if (countEl) countEl.textContent = `${Game.skinIndex + 1} / ${SKIN_COUNT}`;
      for (let i=0;i<SKIN_COUNT;i++) {
        const isChamp = i===4;
        const isGift  = i===5;
        const hasGift = localStorage.getItem("snake_has_gift_skin")==="true";
        const locked  = (isChamp && !Game.isChampion) || (isGift && !hasGift);

        let cls = "skin-card";
        if (Game.skinIndex===i) cls += " active";
        if (locked) cls += " locked";
        if (isChamp) cls += " champion-skin";

        const card = document.createElement("div");
        card.className = cls;
        card.innerHTML = `
          ${isChamp ? '<div class="skin-badge"><svg width="10" height="10" aria-hidden="true" style="vertical-align:middle" ><use href="#ico-crown"/></svg></div>' : ''}
          ${locked ? '<div class="lock-icon"><svg width="10" height="10" aria-hidden="true" style="vertical-align:middle" ><use href="#ico-lock"/></svg></div>' : ''}
        `;
        const src = Assets.parts[i]?.preview;
        if (src) {
          const img = document.createElement("img");
          img.src = src;
          card.insertBefore(img, card.firstChild);
        }
        // else: the .skin-card::before procedural orb is shown automatically
        card.onclick = () => {
          if (locked) {
            if (isChamp) this.toast("Apenas o Líder Mundial pode usar esta Skin!", true);
            else this.toast("Esta skin rara é recebida via Presente Especial!", true);
            return;
          }
          Game.skinIndex = i;
          localStorage.setItem("snake_selected_skin", i);
          Sfx.play("select");
          this.buildSkinGrids();
        };
        g.appendChild(card);
      }
    });
  },

  /* ── HUD ── */
  updateHUD() {
    document.getElementById("hud-score").textContent = Game.score;
    document.getElementById("hud-len").textContent   = Game.snake.length;
    const best = Game.highScores[0]?.score || 0;
    document.getElementById("hud-best").textContent  = best;
  },
  popScore() {
    const el = document.getElementById("hud-score");
    el.classList.remove("pop");
    void el.offsetWidth;
    el.classList.add("pop");
    setTimeout(()=>el.classList.remove("pop"),200);
  },
  updateBoostUI() {
    const bb = document.getElementById("boost-bar");
    const sp = document.getElementById("boost-speed");
    const im = document.getElementById("boost-immortal");
    const spf = document.getElementById("boost-speed-fill");
    const imf = document.getElementById("boost-immortal-fill");
    const hasAny = Game.activeBoosts.speed>0 || Game.activeBoosts.immortal>0;
    bb.classList.toggle("visible", hasAny);
    sp.classList.toggle("active", Game.activeBoosts.speed>0);
    im.classList.toggle("active", Game.activeBoosts.immortal>0);
    spf.style.width = `${Math.max(0,Game.activeBoosts.speed/Game.activeBoosts.speedMax*100)}%`;
    imf.style.width = `${Math.max(0,Game.activeBoosts.immortal/Game.activeBoosts.immortalMax*100)}%`;
  },
  hideBoosts() {
    document.getElementById("boost-bar").classList.remove("visible");
    document.getElementById("boost-speed").classList.remove("active");
    document.getElementById("boost-immortal").classList.remove("active");
  },
  toggleMute() {
    Sfx.muted = !Sfx.muted;
    document.getElementById("mute-btn").innerHTML = Sfx.muted
      ? '<svg aria-hidden="true"><use href="#ico-sound-off"/></svg>'
      : '<svg aria-hidden="true"><use href="#ico-sound-on"/></svg>';
  },

  /* ── Controls menu ── */
  buildControlsList() {
    const modes = [
      {id:"joystick", icon:'<svg width="26" height="26" aria-hidden="true"><use href="#ico-joystick"/></svg>', title:"JOYSTICK DINÂMICO", desc:"Controle virtual aparece onde você tocar."},
      {id:"swipe",    icon:'<svg width="26" height="26" aria-hidden="true"><use href="#ico-swipe"/></svg>', title:"SWIPE GESTURES",    desc:"Deslize o dedo para mudar direção. Tela limpa."},
      {id:"dpad",     icon:'<svg width="26" height="26" aria-hidden="true"><use href="#ico-dpad"/></svg>', title:"BOTÕES (D-PAD)",    desc:"Botões fixos de direção no canto."},
      {id:"split",    icon:'<svg width="26" height="26" aria-hidden="true"><use href="#ico-split"/></svg>', title:"BOTÕES LATERAIS",   desc:"Controles para duas mãos. Estilo gamepad."},
    ];
    const list = document.getElementById("control-list");
    list.innerHTML = "";
    modes.forEach(m => {
      const el = document.createElement("div");
      el.className = `control-item${Game.controlMode===m.id?" active":""}`;
      el.innerHTML = `
        <div class="ctrl-icon">${m.icon}</div>
        <div class="ctrl-body">
          <div class="ctrl-title">${m.title}</div>
          <div class="ctrl-desc">${m.desc}</div>
        </div>
        <div class="ctrl-check"><div class="ctrl-check-dot"></div></div>
      `;
      el.onclick = () => {
        Game.controlMode = m.id;
        localStorage.setItem("snake_control_mode", m.id);
        Sfx.play("select");
        this.buildControlsList();
      };
      list.appendChild(el);
    });
  },

  /* ── Ranking ── */
  renderRankingList(listId, scores) {
    const ul = document.getElementById(listId);
    if (!ul) return;
    const medals = ['<svg width="16" height="16" aria-hidden="true" style="vertical-align:middle"><use href="#ico-medal-1"/></svg>','<svg width="16" height="16" aria-hidden="true" style="vertical-align:middle"><use href="#ico-medal-2"/></svg>','<svg width="16" height="16" aria-hidden="true" style="vertical-align:middle"><use href="#ico-medal-3"/></svg>'];
    ul.innerHTML = scores.length === 0
      ? `<li class="score-row" style="color:var(--c-muted);justify-content:center;">Sem recordes ainda</li>`
      : scores.map((s,i) => {
          const rankCls = i<3 ? ` rank-${i+1}` : "";
          const medal   = medals[i] || "";
          const date    = s.timestamp ? this.fmtDate(s.timestamp) : "";
          return `<li class="score-row${rankCls}">
            <span class="rank-num">${i+1}</span>
            ${medal ? `<span class="rank-medal">${medal}</span>` : ""}
            <span class="score-name">${s.name}${i===0?' <svg width="13" height="13" style="vertical-align:middle;color:#ffd700" aria-hidden="true"><use href="#ico-crown"/></svg>':''}</span>
            <span class="score-pts">${s.score.toLocaleString()}</span>
            ${date ? `<span class="score-date">${date}</span>` : ""}
          </li>`;
        }).join("");
  },
  fmtDate(ts) {
    try {
      const d = ts?.toDate ? ts.toDate() : new Date(ts);
      return d.toLocaleString("pt-BR",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"});
    } catch { return ""; }
  },
  async loadMenuRanking() {
    const ul = document.getElementById("menu-ranking-list");
    ul.innerHTML = `<li class="score-row" style="color:var(--c-muted);justify-content:center;">Carregando...</li>`;
    try {
      const scores = window.FB ? await window.FB.fetch() : Game.highScores;
      this.checkChampion(scores);
      this.renderRankingList("menu-ranking-list", scores);
    } catch { this.renderRankingList("menu-ranking-list", Game.highScores); }
  },
  checkChampion(scores) {
    const myId = String(localStorage.getItem("snake_player_id"));
    const was  = Game.isChampion;
    Game.isChampion = scores.length > 0 && String(scores[0].playerId) === myId;
    if (Game.isChampion && !was) {
      this.toast("VOCÊ É O NOVO LÍDER MUNDIAL! SKIN DOURADA LIBERADA!");
      Sfx.play("victory");
    }
    this.buildSkinGrids();
  },

  /* ── Game flow ── */
  showHelper(visible) {
    const h = document.getElementById("controls-helper");
    if (!h) return;
    h.classList.toggle("visible", !!visible);
    if (visible) UI.repositionHelper();
  },
  repositionHelper() {
    const h = document.getElementById("controls-helper");
    if (!h) return;
    const gap = 20;
    const idealLeft = boardX - h.offsetWidth - gap;
    h.style.left = Math.max(8, idealLeft) + "px";
  },
  startGame() {
    this.showScreen(null); // hide all
    document.querySelectorAll(".screen").forEach(s=>s.classList.remove("active"));
    document.getElementById("pause-overlay").classList.remove("show");
    Sfx.play("start");
    Game.playing = true;
    Game.init();
    this.showHelper(true);
  },
  restartGame() {
    document.getElementById("screen-gameover").classList.remove("active");
    document.getElementById("pause-overlay").classList.remove("show");
    Game.playing = true;
    Game.init();
    this.showHelper(true);
  },
  goToMenu() {
    document.getElementById("screen-gameover").classList.remove("active");
    document.getElementById("pause-overlay").classList.remove("show");
    document.getElementById("dpad").style.display = "none";
    document.getElementById("split-controls").style.display = "none";
    Game.playing = false; Game.over = false;
    this.showView("view-main");
    this.showScreen("screen-start");
    this.loadMenuRanking();
    this.showHelper(false);
  },
  async showEndScreen(title, eyebrow) {
    const elapsed = Math.floor((Date.now() - Game.startTime) / 1000);
    const mins = Math.floor(elapsed/60), secs = elapsed%60;

    document.getElementById("end-title").textContent   = title;
    document.getElementById("end-eyebrow").textContent = eyebrow;
    document.getElementById("end-score").textContent   = Game.score.toLocaleString();
    document.getElementById("end-planets").textContent = Game.planetsEaten;
    document.getElementById("end-maxlen").textContent  = Game.maxLen;
    document.getElementById("end-time").textContent    = `${mins}:${String(secs).padStart(2,"0")}`;

    // local highscores
    const saved = localStorage.getItem("snake_highscores");
    Game.highScores = saved ? JSON.parse(saved) : [];

    // check if global record
    let scores = Game.highScores;
    try { if (window.FB) scores = await window.FB.fetch(); } catch {}
    this.checkChampion(scores);
    const isRecord = Game.score > 0 && (scores.length < 8 || Game.score > scores.at(-1)?.score);
    const banner = document.getElementById("record-banner");
    banner.classList.toggle("show", isRecord);

    this.renderRankingList("gameover-ranking-list", scores);
    this.showScreen("screen-gameover");
    document.getElementById("dpad").style.display = "none";
    document.getElementById("split-controls").style.display = "none";
    this.showHelper(false);
  },
  async saveScore() {
    const input = document.getElementById("player-name-input");
    const btn   = document.getElementById("save-btn");
    const name  = (input.value.trim().toUpperCase() || "ANON").slice(0,10);
    btn.disabled = true; btn.textContent = "ENVIANDO...";
    this.toast("Enviando para o universo...");

    // save local
    const pid = localStorage.getItem("snake_player_id") || "00000";
    Game.highScores.push({ name, score: Game.score, playerId: pid });
    Game.highScores.sort((a,b)=>b.score-a.score);
    Game.highScores = Game.highScores.slice(0,8);
    localStorage.setItem("snake_highscores", JSON.stringify(Game.highScores));

    // save global
    try {
      if (window.FB) await window.FB.upload(name, Game.score);
      this.toast("Score enviado para a central mundial!");
    } catch { this.toast("Erro ao enviar ranking.", true); }

    document.getElementById("record-banner").classList.remove("show");
    const scores = window.FB ? await window.FB.fetch() : Game.highScores;
    this.renderRankingList("gameover-ranking-list", scores);
    btn.disabled = false; btn.textContent = "SALVAR RECORDE";
    input.value = "";
  },

  /* ── Gift ── */
  async claimGift() {
    if (!this.currentGift) return;
    this.toast("Resgatando seu presente...");
    try {
      await window.FB.claimGift(this.currentGift.id);
      if (this.currentGift.type==="skin") {
        localStorage.setItem("snake_has_gift_skin","true");
        this.toast("INCRÍVEL! Skin COSMIC GIFT desbloqueada!");
        this.buildSkinGrids();
      } else { this.toast("Presente resgatado!"); }
      document.getElementById("present-overlay").classList.remove("show");
      Sfx.play("victory");
      for (let i=0;i<15;i++) setTimeout(()=>{
        Game.particles.push(new Particle(W/2+((Math.random()-0.5)*200), H/2+((Math.random()-0.5)*150), CFG.colors.gold, {speed:7+Math.random()*4,decay:0.014}));
      }, i*40);
    } catch { this.toast("Erro ao resgatar presente. Tente novamente.", true); }
  },
};

/* ═══════════════════════════════════════════════════════════════
   INPUT: KEYBOARD
═══════════════════════════════════════════════════════════════ */
window.addEventListener("keydown", e => {
  if (e.target.tagName==="INPUT" || e.target.tagName==="TEXTAREA") return;
  if (e.key===" " && e.target.tagName==="BUTTON") { e.preventDefault(); return; }
  if ([" ","p","P","Escape"].includes(e.key)) {
    if (Game.playing && !Game.over) { Game.togglePause(); return; }
  }
  if (!Game.playing || Game.paused) return;
  const MAP = {
    ArrowUp:{x:0,y:-1}, w:{x:0,y:-1}, W:{x:0,y:-1},
    ArrowDown:{x:0,y:1}, s:{x:0,y:1}, S:{x:0,y:1},
    ArrowLeft:{x:-1,y:0}, a:{x:-1,y:0}, A:{x:-1,y:0},
    ArrowRight:{x:1,y:0}, d:{x:1,y:0}, D:{x:1,y:0},
  };
  const dir = MAP[e.key];
  if (dir) { e.preventDefault(); Game.addInput(dir); }
});

/* ═══════════════════════════════════════════════════════════════
   INPUT: JOYSTICK (Mobile Dynamic)
═══════════════════════════════════════════════════════════════ */
const Joystick = {
  layer: document.getElementById("joystick-layer"),
  base:  document.getElementById("joybase"),
  stick: document.getElementById("joystick"),
  active: false, sx:0, sy:0, maxDist:60,

  start(e) {
    if (Game.controlMode!=="joystick" || !Game.playing || Game.paused || Game.over) return;
    this.active = true;
    const t = e.touches[0];
    this.sx = t.clientX; this.sy = t.clientY;
    this.layer.style.display = "block";
    this.base.style.left = this.sx + "px";
    this.base.style.top  = this.sy + "px";
    this.stick.style.transform = "translate(-50%,-50%)";
  },
  move(e) {
    if (!this.active) return;
    e.preventDefault();
    const t = e.touches[0];
    const dx = t.clientX - this.sx, dy = t.clientY - this.sy;
    const dist = Math.hypot(dx,dy);
    const ang  = Math.atan2(dy,dx);
    const md   = Math.min(dist,this.maxDist);
    this.stick.style.transform = `translate(calc(-50% + ${Math.cos(ang)*md}px), calc(-50% + ${Math.sin(ang)*md}px))`;
    if (dist > 20) {
      if (Math.abs(dx)>Math.abs(dy)) Game.addInput({x:dx>0?1:-1,y:0});
      else                           Game.addInput({x:0,y:dy>0?1:-1});
    }
  },
  end() {
    this.active = false;
    this.layer.style.display = "none";
    this.stick.style.transform = "translate(-50%,-50%)";
  },
};

/* ═══════════════════════════════════════════════════════════════
   INPUT: SWIPE
═══════════════════════════════════════════════════════════════ */
const Swipe = {
  sx:0, sy:0,
  start(e) {
    if (Game.controlMode!=="swipe"||!Game.playing||Game.paused||Game.over) return;
    this.sx=e.touches[0].clientX; this.sy=e.touches[0].clientY;
  },
  end(e) {
    if (Game.controlMode!=="swipe"||!Game.playing||Game.paused||Game.over) return;
    const dx=e.changedTouches[0].clientX-this.sx, dy=e.changedTouches[0].clientY-this.sy;
    if (Math.hypot(dx,dy)<28) return;
    if (Math.abs(dx)>Math.abs(dy)) Game.addInput({x:dx>0?1:-1,y:0});
    else                           Game.addInput({x:0,y:dy>0?1:-1});
  },
};

/* ═══════════════════════════════════════════════════════════════
   INPUT: DPAD / SPLIT BUTTONS
═══════════════════════════════════════════════════════════════ */
const DIR_BTN = {up:{x:0,y:-1},down:{x:0,y:1},left:{x:-1,y:0},right:{x:1,y:0}};
document.querySelectorAll(".dpad-btn, .split-btn").forEach(btn => {
  ["touchstart","mousedown"].forEach(ev => {
    btn.addEventListener(ev, e => {
      e.preventDefault(); e.stopPropagation();
      const d = DIR_BTN[btn.dataset.dir];
      if (d && Game.playing) Game.addInput(d);
    }, {passive:false});
  });
  btn.addEventListener("touchend", e => { e.preventDefault(); e.stopPropagation(); }, {passive:false});
});

/* ── Global touch events ── */
window.addEventListener("touchstart", e => {
  if (Game.controlMode==="joystick") Joystick.start(e);
  if (Game.controlMode==="swipe")    Swipe.start(e);
}, {passive:false});
window.addEventListener("touchmove", e => {
  if (Game.controlMode==="joystick") Joystick.move(e);
}, {passive:false});
window.addEventListener("touchend", e => {
  if (Game.controlMode==="joystick") Joystick.end();
  if (Game.controlMode==="swipe")    Swipe.end(e);
});
window.addEventListener("touchcancel", () => Joystick.end());

// Tap to pause on mobile
window.addEventListener("click", e => {
  const safe = ["button",".skin-card",".control-item",".dpad-btn",".split-btn","#mute-btn"];
  if (safe.some(s=>e.target.closest(s))) return;
  if (Game.playing && !Game.over && (isMobile || isTouch)) Game.togglePause();
});

/* ═══════════════════════════════════════════════════════════════
   GAME LOOP
═══════════════════════════════════════════════════════════════ */
let lastTime=0, frameCount=0, fpsLast=0, fps=0, rafId=null;

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    if (!Game.paused) Game.togglePause();
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
  } else {
    if (!rafId) { lastTime = performance.now(); rafId = requestAnimationFrame(loop); }
  }
});

function loop(ts) {
  const dt = Math.min(ts-(lastTime||ts), 200);
  lastTime = ts;
  frameCount++;
  if (ts-fpsLast >= 500) {
    fps = Math.round(frameCount * 1000 / (ts - fpsLast));
    frameCount = 0; fpsLast = ts;
    const meter = document.getElementById("fps-meter");
    if (meter) {
      const numEl = meter.querySelector(".fps-num");
      if (numEl) numEl.textContent = fps;
      meter.classList.toggle("warn", fps < 50 && fps >= 30);
      meter.classList.toggle("bad",  fps < 30);
    }
  }

  drawBackground(dt);
  Game.update(dt);
  Game.draw();
  rafId = requestAnimationFrame(loop);
}

/* ═══════════════════════════════════════════════════════════════
   INIT
═══════════════════════════════════════════════════════════════ */
async function init() {
  // Try the deep-space backdrop only if it exists; always layer the gradient overlays.
  const fallback =
    "radial-gradient(ellipse at 20% 0%, rgba(0,80,120,0.18), transparent 55%)," +
    "radial-gradient(ellipse at 85% 100%, rgba(60,0,110,0.14), transparent 55%)";
  document.body.style.backgroundImage = fallback + ",url('assets/SnakeAssets/Imagens/background.jpg')";
  document.body.style.backgroundSize = "cover, cover, cover";

  // Player ID
  let pid = localStorage.getItem("snake_player_id");
  if (!pid || pid.length!==5) { pid=String(Math.floor(10000+Math.random()*90000)); localStorage.setItem("snake_player_id",pid); }
  document.getElementById("player-id-display").textContent = "ID " + pid;

  // Local highscores
  const saved = localStorage.getItem("snake_highscores");
  if (saved) try { Game.highScores = JSON.parse(saved); } catch {}

  // Skin index persist
  Game.skinIndex = parseInt(localStorage.getItem("snake_selected_skin")) || 0;

  // Build static UI
  UI.buildControlsList();

  // Load assets
  Assets.load();
  // Ensure skin grids built after a tick even if images fail
  setTimeout(() => UI.buildSkinGrids(), 500);

  // Start loop
  lastTime = performance.now();
  rafId = requestAnimationFrame(loop);

  // Fetch global data async
  const tryGlobal = async (retries=0) => {
    if (!window.FB) {
      if (retries > 25) return;
      return setTimeout(()=>tryGlobal(retries+1), 400);
    }
    try {
      const [scores, gift] = await Promise.all([
        window.FB.fetch(),
        window.FB.checkGift(pid),
      ]);
      if (scores.length) {
        UI.checkChampion(scores);
        Game.highScores = scores;
      }
      if (gift) {
        UI.currentGift = gift;
        document.getElementById("present-msg").textContent = `"${gift.message || 'Você recebeu um presente especial!'}"`;
        document.getElementById("present-overlay").classList.add("show");
        Sfx.play("bonus");
      }
    } catch(e) { console.error("Firebase init error:", e); }
  };
  tryGlobal();

  // Remove loading screen, always fires, independent of Firebase
  const removeLoading = () => {
    const ls = document.getElementById("loading-screen");
    if (!ls) return;
    ls.classList.add("fade-out");
    setTimeout(() => { if (ls.parentNode) ls.remove(); }, 800);
  };
  setTimeout(removeLoading, 1400);
}

init();
