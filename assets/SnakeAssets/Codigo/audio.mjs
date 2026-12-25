// Compõe a música e os sons e grava em assets/SnakeAssets/Audio. Uso: node assets/SnakeAssets/Codigo/audio.mjs (precisa do ffmpeg)
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SR = 44100, { sin, exp, PI, min, max, abs, tanh, floor, round } = Math, DOIS = PI * 2;
const pasta = join(dirname(fileURLToPath(import.meta.url)), '../Audio'); mkdirSync(pasta, { recursive: true });
let semente = 7; const acaso = (a = 0, b = 1) => { semente = semente * 1664525 + 1013904223 >>> 0; return a + (b - a) * semente / 4294967296; };
const hz = nota => 440 * 2 ** ((nota - 69) / 12), pista = s => [new Float32Array(round(s * SR)), new Float32Array(round(s * SR))];
const mistura = (para, de, v = 1) => { for (let c = 0; c < 2; c++) for (let i = min(para[c].length, de[c].length); i--;) para[c][i] += de[c][i] * v; return para; };

// Escreve uma voz mono na pista: `f(t, i)` devolve a amostra; `lado` vai de -1 a 1
function voz(p, t0, dura, v, lado, f) {
  if (t0 * SR >= p[0].length) return;
  const i0 = round(t0 * SR), n = min(round(dura * SR), p[0].length - i0), e = v * Math.sqrt((1 - lado) / 2), d = v * Math.sqrt((1 + lado) / 2);
  for (let i = 0; i < n; i++) { const s = f(i / SR, i); p[0][i0 + i] += s * e; p[1][i0 + i] += s * d; }
}
const suave = (t, ataque, dura, solta) => min(1, t / ataque) * min(1, max(0, (dura - t) / solta));
// Filtro de estado variável: passa-baixa, faixa e passa-alta com corte móvel
const filtro = () => { let a = 0, b = 0; return (x, corte, q = .7) => { const g = Math.tan(PI * min(corte, SR * .45) / SR), k = 1 / q, h = (x - (g + k) * a - b) / (1 + g * (g + k)), m = g * h + a, l = g * m + b; a = g * h + m; b = g * m + l; return [l, m * k, h]; }; };
const serra = () => { let f = acaso(); return freq => { const d = freq / SR; f += d; if (f >= 1) f -= 1; let y = 2 * f - 1; if (f < d) { const t = f / d; y -= t + t - t * t - 1; } else if (f > 1 - d) { const t = (f - 1) / d; y -= t * t + t + t + 1; } return y; }; };

const teclado = (p, t, nota, v, lado = 0, dura = 2.2) => { const f = hz(nota), claro = .85 + v * 2; voz(p, t, dura, v, lado, x => { const e = min(1, x / .004) * exp(-x * (1.5 + f / 700)) * min(1, (dura - x) / .08); return e * (sin(DOIS * f * x + claro * exp(-x * 5) * sin(DOIS * f * x)) + .20 * exp(-x * 20) * sin(DOIS * f * 7 * x)); }); };
const sino = (p, t, nota, v, lado = 0, cai = 3.2) => { const f = hz(nota); voz(p, t, 6 / cai, v, lado, x => min(1, x / .002) * (exp(-x * cai) * sin(DOIS * f * x) + .32 * exp(-x * cai * 1.9) * sin(DOIS * f * 2.756 * x) + .12 * exp(-x * cai * 3.6) * sin(DOIS * f * 5.404 * x))); };
const flauta = (p, t, nota, v, dura, lado = 0) => { const f = hz(nota), r = filtro(); let fase = 0; voz(p, t, dura + .7, v, lado, x => { fase += DOIS * f * (1 + .0045 * min(1, max(0, x - .5)) * sin(DOIS * 4.6 * x)) / SR; const e = suave(x, .16, dura + .7, .75); return e * (sin(fase) + .30 * sin(2 * fase) + .16 * sin(3 * fase) + .06 * sin(4 * fase) + r(acaso(-1, 1), f * 2, 3)[1] * .07); }); };
const manto = (p, t, notas, dura, v, corte, ataque = 1.3, solta = 1.7) => notas.forEach((nota, k) => { for (const l of [-1, 1]) { const a = serra(), b = serra(), f = hz(nota), r1 = filtro(), r2 = filtro(); voz(p, t, dura + solta, v / notas.length, l * (.35 + .15 * (k % 3)), x => { const c = corte(t + x) * (.6 + .4 * min(1, x / (ataque * 1.4))); return suave(x, ataque, dura + solta, solta) * r2(r1(a(f * (1 + l * .0021)) + b(f * (1 - l * .0034)), c)[0], c)[0]; }); } });
const queda = (p, t, de, ate, dura, v, ritmo = 9) => { let f = 0; voz(p, t, dura, v, 0, x => { f += DOIS * (ate + (de - ate) * exp(-x * ritmo)) / SR; return sin(f) * suave(x, .003, dura, dura * .85); }); };
const sopro = (p, t, dura, v, corte, forma, q = .8, tipo = 1) => { for (const l of [-1, 1]) { const r = filtro(); voz(p, t, dura, v, l * .8, x => r(acaso(-1, 1), corte(x / dura), q)[tipo] * forma(x / dura)); } };
// Estalo de pedra: um toque curto de ruído em ressonâncias graves
const pedra = (p, t, v, tom = 1, lado = 0, cai = 60) => { const rs = [430, 910, 1540, 2650].map(f => [f * tom * acaso(.94, 1.06), filtro()]); voz(p, t, .16, v, lado, x => { const s = acaso(-1, 1) * exp(-x * 420) * 2.4; return rs.reduce((a, [f, r], i) => a + r(s, f, 16)[1] * (1 - i * .18), 0) * exp(-x * cai); }); };

function sala(p, tempo, abafa = .35, antes = .018) {
  const linhas = [1423, 1777, 2137, 2521, 2879, 3221, 3617, 3989], b = linhas.map(n => new Float32Array(n)), i = linhas.map(() => 0), lp = linhas.map(() => 0), g = linhas.map(n => 10 ** (-3 * n / SR / tempo)), n = p[0].length, d = round(antes * SR), saida = [new Float32Array(n), new Float32Array(n)], v = new Float32Array(8);
  for (let k = 0; k < n; k++) {
    let soma = 0; for (let j = 0; j < 8; j++) { v[j] = b[j][i[j]]; lp[j] += (v[j] - lp[j]) * (1 - abafa); v[j] = lp[j] * g[j]; soma += v[j]; }
    const e = k >= d ? p[0][k - d] : 0, r = k >= d ? p[1][k - d] : 0; soma *= .25;
    for (let j = 0; j < 8; j++) { b[j][i[j]] = (j % 2 ? r : e) + v[j] - soma; i[j] = (i[j] + 1) % linhas[j]; }
    saida[0][k] = (v[0] - v[2] + v[4] - v[6]) * .5; saida[1][k] = (v[1] - v[3] + v[5] - v[7]) * .5;
  }
  return saida;
}
function eco(p, atraso, volta) { const n = p[0].length, d = round(atraso * SR), s = [new Float32Array(n), new Float32Array(n)]; let a = 0, b = 0; for (let k = d; k < n; k++) { a += ((p[0][k - d] + p[1][k - d]) * .5 + s[1][k - d] * volta - a) * .42; b += (s[0][k - d] * volta * 1.25 - b) * .5; s[0][k] = a; s[1][k] = b; } return s; }
function semGrave(p, corte) { for (const c of p) { const r = filtro(); for (let i = 0; i < c.length; i++) c[i] = r(c[i], corte)[2]; } return p; }

function grava(nome, p, pico, taxa) {
  let m = 0; for (const c of p) for (const x of c) m = max(m, abs(x));
  const n = p[0].length, dados = new Float32Array(n * 2), k = pico * 1.12 / m, teto = tanh(1.12);
  for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) dados[i * 2 + c] = tanh(p[c][i] * k / pico) / teto * pico;
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', `${SR}`, '-ac', '2', '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', taxa, join(pasta, `${nome}.mp3`)], { input: Buffer.from(dados.buffer), maxBuffer: 1 << 28 });
}
function som(nome, dura, pico, monta, { cauda = 1.1, molhado = .22 } = {}) {
  const p = pista(dura); monta(p); mistura(p, sala(p, cauda), molhado); semGrave(p, 32);
  const f = round(.12 * SR), n = p[0].length; for (const c of p) for (let i = 0; i < f; i++) c[n - 1 - i] *= i / f;
  grava(nome, p, pico, '112k');
}

// ── Sons ─────────────────────────────────────────────────────────────────────
// Todos em fá maior / ré menor, o tom da música, para caber por cima de qualquer acorde
som('comeu', .55, .62, p => {
  queda(p, 0, 170, 62, .11, .75, 26);
  let f = 0; voz(p, .012, .13, .62, 0, x => { f += DOIS * (330 + 470 * min(1, x / .075) ** 1.6) / SR; return sin(f) * suave(x, .006, .13, .085); });
  for (let i = 0; i < 4; i++) pedra(p, i * .017 + acaso(0, .006), .34 - i * .05, acaso(1.1, 1.9), acaso(-.4, .4), 95);
  teclado(p, .035, 77, .20, 0, .45);
}, { cauda: .7, molhado: .12 });
som('escolha', .40, .42, p => { pedra(p, 0, .8, .82); pedra(p, .012, .35, 1.3, .2); queda(p, 0, 190, 95, .07, .4, 30); teclado(p, .01, 72, .12, 0, .35); }, { cauda: .6, molhado: .14 });
som('inicio', 2.1, .55, p => {
  sopro(p, 0, 1.05, .55, x => 260 + 2400 * x ** 2.2, x => x ** 2 * (1 - x) ** .6 * 2.6, 1.1);
  [[50, .0], [57, .16], [62, .32], [69, .50], [77, .72]].forEach(([n, t], i) => teclado(p, t, n, .24 + i * .03, (i % 2 ? .4 : -.4), 1.6)); sino(p, .74, 81, .14, .2);
  queda(p, .72, 105, 43, .5, .6);
}, { cauda: 1.7, molhado: .32 });
som('turbo', 1.7, .66, p => {
  sopro(p, 0, 1.45, 1.05, x => 240 + 4200 * min(1, x / .32) ** 1.7 * (1 - .75 * max(0, x - .32)), x => min(1, x / .16) * (1 - x) ** 1.6, .9);
  sopro(p, 0, 1.5, 1.5, () => 170, x => min(1, x / .05) * (1 - x) ** 1.4 * (.8 + .2 * sin(x * 190)), .8, 0);
  queda(p, 0, 120, 44, .45, .8, 8);
  const a = serra(), b = serra(), r = filtro(); voz(p, 0, .8, .26, 0, x => { const f = 146.8 * 2 ** min(1, x / .34); return r(a(f) + b(f * 1.007), 400 + 2600 * min(1, x / .34), 1.1)[0] * suave(x, .03, .8, .45); });
  [62, 69, 74, 81].forEach((n, i) => teclado(p, .05 + i * .075, n, .24, i % 2 ? .45 : -.45, .9));
}, { cauda: 1.0, molhado: .18 });
som('escudo', 2.2, .55, p => {
  [53, 60, 65, 69, 72, 77].forEach((n, i) => { const f = hz(n); voz(p, i * .045, 1.8, .22, i % 2 ? .6 : -.6, x => suave(x, .09, 1.8, 1.5) * (sin(DOIS * f * x) + .30 * sin(DOIS * f * 2.003 * x)) * (.82 + .18 * sin(DOIS * 6.5 * x + i))); });
  let g = 0; voz(p, 0, .7, .75, 0, x => { g += DOIS * (58 + 58 * min(1, x / .22)) / SR; return (sin(g) + .3 * sin(2 * g)) * suave(x, .03, .7, .5); });
  sopro(p, 0, .9, .28, x => 900 + 5200 * x, x => sin(PI * x) ** 2, 2.5); sino(p, .25, 84, .13, .3, 2.6); sino(p, .33, 89, .08, -.3, 2.6);
}, { cauda: 1.8, molhado: .30 });
som('pontos', 1.7, .55, p => {
  [77, 81, 84, 89, 93].forEach((n, i) => sino(p, i * .068, n, .34 - i * .035, (i - 2) * .28, 3.4)); [65, 69, 72].forEach(n => teclado(p, 0, n, .17, 0, 1.1));
  for (let i = 0; i < 14; i++) sino(p, .25 + acaso(0, .55), 96 + [0, 1, 5, 9, 12][floor(acaso(0, 5))], .022, acaso(-.9, .9), 9);
}, { cauda: 1.4, molhado: .26 });
som('fim', 3.0, .68, p => {
  queda(p, 0, 115, 34, .85, 1.1, 7); sopro(p, 0, .8, 1.1, x => 1500 * (1 - x) ** 2 + 90, x => (1 - x) ** 3, .7, 0);
  for (let i = 0; i < 26; i++) { const t = acaso(0, 1) ** 1.8 * .95; pedra(p, .02 + t, acaso(.12, .42) * (1 - t * .7), acaso(.5, 1.5), acaso(-.9, .9), 50); }
  [[69, .30], [65, .58], [62, .86], [57, 1.20]].forEach(([n, t], i) => teclado(p, t, n, .30 - i * .02, i % 2 ? .25 : -.25, 1.8)); manto(p, .3, [50, 57, 62, 65], .9, .30, () => 620, .5, 1.3);
}, { cauda: 2.2, molhado: .34 });
som('vitoria', 5.2, .66, p => {
  manto(p, 0, [46, 58, 62, 65, 69], .85, .5, () => 1500, .10, .5); manto(p, .9, [48, 60, 64, 67, 74], .85, .5, () => 1800, .10, .5); manto(p, 1.8, [41, 57, 60, 65, 69, 72], 1.6, .72, x => 2300 - 300 * (x - 1.8), .10, 1.6);
  [[65, 0], [70, .15], [74, .30], [77, .45], [67, .9], [72, 1.05], [76, 1.2], [79, 1.35], [77, 1.8], [81, 1.95], [84, 2.1], [89, 2.25]].forEach(([n, t], i) => { teclado(p, t, n, .30, i % 2 ? .4 : -.4, 1.8); sino(p, t, n + 12, .06, i % 2 ? -.5 : .5); });
  for (const [t, f] of [[0, 58], [.9, 65], [1.8, 87]]) queda(p, t, f * 1.8, f * .75, .7, .65, 8); sopro(p, 1.35, 1.6, .22, x => 3000 + 4000 * x, x => x < .28 ? (x / .28) ** 2 : (1 - (x - .28) / .72) ** 2, .8);
}, { cauda: 2.4, molhado: .34 });
// O meteoro do presente encosta aos 1,25 s, junto com o desenho
som('chegada', 3.0, .60, p => {
  sopro(p, 0, 1.5, 1.2, x => 2600 * exp(-x * 2.4) + 150, x => (min(1, x / .83)) ** 2.2 * (x < .83 ? 1 : (1 - (x - .83) / .17) ** 2), .8); sopro(p, 0, 1.6, 1.4, () => 140, x => min(1, x / .8) ** 2 * (x < .8 ? 1 : (1 - (x - .8) / .2)), .8, 0);
  queda(p, 1.22, 100, 36, .9, 1.0, 7); for (let i = 0; i < 9; i++) pedra(p, 1.24 + acaso(0, .4), acaso(.1, .3), acaso(.5, 1.2), acaso(-.8, .8), 45);
  [53, 60, 65, 72].forEach((n, i) => teclado(p, 1.42 + i * .11, n, .22, i % 2 ? .4 : -.4, 1.4));
}, { cauda: 2.0, molhado: .30 });
som('racha', 1.5, .55, p => {
  sopro(p, 0, 1.35, 1.5, x => 90 + 260 * x, x => min(1, x / .78) ** 1.6 * (x < .8 ? 1 : 1 - (x - .8) / .2), .8, 0);
  for (let i = 0; i < 30; i++) { const t = acaso(0, 1) ** .55 * 1.15; pedra(p, t, .10 + .42 * t * acaso(.5, 1), acaso(.6, 1.7), acaso(-.8, .8), 55); }
  const a = serra(), r = filtro(); voz(p, 0, 1.35, .20, 0, x => r(a(73.4 * 2 ** (x / 1.6)), 180 + 900 * (x / 1.35) ** 2, 1.4)[0] * suave(x, .7, 1.35, .25));
}, { cauda: 1.0, molhado: .18 });
som('abriu', 4.4, .70, p => {
  queda(p, 0, 135, 33, .9, 1.2, 7); sopro(p, 0, 1.0, 1.3, x => 5200 * (1 - x) ** 2.4 + 130, x => (1 - x) ** 2.6, .7, 0);
  for (let i = 0; i < 34; i++) { const t = acaso(0, 1) ** 2 * 1.1; pedra(p, .01 + t, acaso(.12, .45) * (1 - t * .7), acaso(.6, 1.9), acaso(-1, 1), 55); }
  manto(p, .10, [41, 53, 60, 65, 69, 72], 1.7, .62, x => 700 + 1700 * min(1, x), .35, 1.6);
  [65, 69, 72, 77, 81, 84, 89].forEach((n, i) => { teclado(p, .22 + i * .085, n, .25, i % 2 ? .45 : -.45, 1.9); sino(p, .22 + i * .085, n + 12, .06, i % 2 ? -.6 : .6, 2.6); });
  for (let i = 0; i < 20; i++) sino(p, .9 + acaso(0, 1.4), 89 + [0, 4, 7, 12][floor(acaso(0, 4))], .024, acaso(-.9, .9), 7);
}, { cauda: 2.4, molhado: .34 });

// ── Música ───────────────────────────────────────────────────────────────────
// 32 compassos a 75 por minuto. Toca duas voltas e o começo da terceira, e guarda a segunda: ela já traz as sobras do fim e emenda no próprio começo
const TEMPO = .8, COMPASSO = TEMPO * 4, VOLTA = COMPASSO * 32, FOLGA = [.25, .6];
const Dm = [38, [53, 57, 60, 64]], Bb = [34, [53, 57, 60, 62]], F = [41, [52, 57, 60, 67]], C = [36, [52, 55, 62, 67]], Fa = [33, [53, 57, 60, 67]], Gm = [31, [53, 58, 62, 69]], Am = [33, [52, 55, 60, 67]], Fc = [36, [53, 57, 60, 67]], Cs = [36, [53, 55, 60, 67]];
const ACORDES = [Dm, Bb, F, C, Dm, Bb, Fa, Cs, Gm, Am, Bb, Fc, Gm, Bb, Dm, Cs];
const CANTO = [[8, 0, 69, 3], [8, 3, 72, 1], [9, 0, 74, 2], [9, 2, 76, 2], [10, 0, 74, 3], [10, 3, 72, 1], [11, 0, 69, 3.5], [12, 0, 67, 3], [12, 3, 69, 1], [13, 0, 72, 3.5], [14, 0, 74, 2], [14, 2, 72, 2], [15, 0, 67, 3.5],
  [16, 0, 70, 3], [16, 3, 74, 1], [17, 0, 77, 3], [17, 3, 74, 1], [18, 0, 76, 3], [18, 3, 72, 1], [19, 0, 69, 3.5], [20, 0, 74, 2], [20, 2, 77, 2], [21, 0, 81, 3], [21, 3, 79, 1], [22, 0, 77, 2], [22, 2, 76, 2], [23, 0, 72, 3.5]];
const DESENHOS = [[0, 2, 1, 3, 2, 4, 3, 2], [0, 1, 2, 4, 3, 2, 1, 3], [0, 3, 2, 4, 1, 3, 2, 5]];
{
  const total = VOLTA * 2 + 4, chao = pista(total), dedos = pista(total), canto = pista(total), brilho = pista(total), ritmo = pista(total);
  for (const v of [0, VOLTA, VOLTA * 2]) {
    semente = 4242;
    ACORDES.forEach(([baixo, notas], k) => {
      const t = v + k * COMPASSO * 2, parte = floor(k / 4), alto = [...notas, notas[0] + 12, notas[1] + 12].map(n => n + 12);
      // O corte do filtro dá um número inteiro de ciclos por volta, senão a emenda mudaria de timbre
      manto(chao, t, notas, COMPASSO * 2 - .3, .60, x => 1080 + 400 * sin(DOIS * 5 * x / VOLTA) + [0, 120, 320, 60][parte]);
      for (const [q, d] of parte === 1 || parte === 2 ? [[0, 5], [5, 1], [6, 2]] : [[0, 7.5]]) { const f = hz(baixo + (q === 5 ? 12 : 0)); voz(chao, t + q * TEMPO, d * TEMPO + .5, .21, 0, x => suave(x, .06, d * TEMPO + .5, .6) * (sin(DOIS * f * x) + .28 * sin(DOIS * 2 * f * x) + .08 * sin(DOIS * 3 * f * x))); }
      for (let i = 0; i < 16; i++) {
        const desenho = DESENHOS[(k + (i > 7)) % 3], cheio = parte === 1 || parte === 2, vale = cheio ? acaso() < .90 : i % 2 === 0 ? acaso() < .85 : acaso() < .22;
        const forca = (i % 8 === 0 ? .20 : i % 2 ? .115 : .15) * acaso(.8, 1.1) * (cheio ? 1 : .92), atraso = acaso(0, .012), lado = sin(i * 2.1) * .5;
        if (vale) teclado(dedos, t + i * TEMPO / 2 + (i % 2) * .022 + atraso, alto[desenho[i % 8]], forca, lado, 2.4);
      }
      if (parte === 0 || parte === 3) { sino(brilho, t + TEMPO * 2, notas[3] + 24, .035, .6, 1.5); sino(brilho, t + TEMPO * 5.5, notas[2] + 24, .028, -.6, 1.5); }
      if (parte === 1 || parte === 2) for (let b = 0; b < 8; b++) {
        if (b % 2 === 0) queda(ritmo, t + b * TEMPO, 78, 44, .26, b % 4 ? .15 : .20, 22);
        if (parte === 2) for (const m of [0, .5]) sopro(ritmo, t + (b + m) * TEMPO, .09, m ? .050 : .026, () => 7200, x => min(1, x * 9) * (1 - x) ** 2, .8);
      }
    });
    CANTO.forEach(([c, q, n, d]) => flauta(canto, v + c * COMPASSO + q * TEMPO, n, .105, d * TEMPO * .94, .08));
    [[24, 77, 6], [26, 74, 6], [28, 69, 6], [30, 67, 5]].forEach(([c, n, d]) => flauta(canto, v + c * COMPASSO, n, .060, d * TEMPO, -.1));
  }
  const tudo = pista(total), envio = pista(total), ecos = eco(mistura(mistura(pista(total), dedos, .8), canto, .5), TEMPO * .75, .38);
  mistura(envio, chao, .35); mistura(envio, dedos, .75); mistura(envio, canto, 1); mistura(envio, brilho, 1.3); mistura(envio, ecos, .5);
  for (const [p, v] of [[chao, .82], [dedos, 1.5], [canto, 1.3], [brilho, 1.6], [ritmo, .9], [ecos, .62], [semGrave(sala(envio, 3.4, .42, .03), 180), .42]]) mistura(tudo, p, v);
  semGrave(tudo, 30);
  for (const c of tudo) { const r = filtro(); for (let i = 0; i < c.length; i++) c[i] += r(c[i], 1500)[2] * 1.1; }
  const de = round((VOLTA - FOLGA[0]) * SR), n = round((VOLTA + FOLGA[0] + FOLGA[1]) * SR);
  grava('musica', tudo.map(c => c.slice(de, de + n)), .80, '112k');
}
