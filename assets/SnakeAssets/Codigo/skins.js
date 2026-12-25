import { limita, suaviza } from './contas.js';

// Superfície de cada skin, calculada ponto a ponto. `a` é a volta do corpo (0 no dorso, ±1 no lado) e `q` o comprimento, em casas.
// O resultado é [relevo, r, g, b, brilho próprio, aspereza, metal].
const { abs, floor, hypot, max, min, sin, cos, PI, exp, sign } = Math;
const mistura = (a, b, t) => a + (b - a) * t, parte = v => v - floor(v);
const acaso = (i, j) => parte(sin(i * 127.1 + j * 311.7) * 43758.5453);
const cor = hex => [16, 8, 0].map(n => ((hex >> n & 255) / 255) ** 2.2);
const tinge = (a, b, t) => [0, 1, 2].map(i => mistura(a[i], b[i], limita(t)));
// Ruído que se repete a cada `n` células no comprimento
const ruido = (x, y, n) => { const i = floor(x), j = floor(y), u = suaviza(0, 1, x - i), v = suaviza(0, 1, y - j), c = (p, q) => acaso(p, (q % n + n) % n); return mistura(mistura(c(i, j), c(i + 1, j), u), mistura(c(i, j + 1), c(i + 1, j + 1), u), v); };
const pontoNaLinha = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = limita(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)); return hypot(px - ax - dx * t, py - ay - dy * t); };
const LADO = .56;

const C = {
  roxoClaro: cor(0x7c36cf), roxo: cor(0x521c9a), roxoFundo: cor(0x260a55), lilas: cor(0xd9a8ff),
  pedra: cor(0x5d5160), pedraFundo: cor(0x2c252f), brasa: cor(0xff5a0a), brasaClara: cor(0xffc040),
  folha: cor(0x3f7a1c), folhaClara: cor(0x6fa52c), folhaFundo: cor(0x14300c), cipo: cor(0x7a4a28), cipoFundo: cor(0x3a2012), broto: cor(0x9be33a),
  chapa: cor(0x565a64), chapaFundo: cor(0x17181c), vermelho: cor(0xff2430), painel: cor(0x1f58c4), painelFundo: cor(0x0c2456), moldura: cor(0x9aa3b0),
  ouro: cor(0xffc445), ouroFundo: cor(0x6e430c), ouroVelho: cor(0xd99a2c), ambar: cor(0xd83a06), ambarClaro: cor(0xff8a2a),
  sol: cor(0xffd042), solFundo: cor(0xb87408), ciano: cor(0x25e6e6),
};

const roxa = (a, q) => {
  const p = abs(a) * LADO, v = parte(q + .34 * a * a), placa = suaviza(.0, .12, v) * (1 - v * .55), dorso = 1 - suaviza(.12, .62, abs(a));
  let c = tinge(C.roxo, C.roxoClaro, dorso * (.35 + .65 * placa)); c = tinge(c, C.roxoFundo, suaviza(.45, 1.1, abs(a)) * .85 + (1 - suaviza(0, .07, v)) * .5);
  const e = escama(a, q, .115, 9), borda = suaviza(0, .35, e.resta); c = tinge(c, C.roxoFundo, (1 - borda) * .38);
  let alt = placa * .030 + borda * .009, luz = 0;
  for (const [pv, pa, r] of [[.20, .52, .066], [.40, .48, .044], [.55, .50, .030], [.80, .55, .050]]) {
    const d = hypot(p - pa * LADO, min(abs(parte(q) - pv), 1 - abs(parte(q) - pv))), t = 1 - suaviza(r * .72, r, d);
    if (t > 0) { alt = max(alt, .03 + .03 * Math.sqrt(max(0, 1 - (d / r) ** 2))); c = tinge(c, C.lilas, t); luz = max(luz, t * .75); }
  }
  return [alt, ...c, luz, mistura(.36, .20, dorso), 0];
};

// Placas de rocha: centros fixos, com a maior no dorso; a fresta entre duas é onde a brasa aparece
const PLACAS = []; for (const s of [-1, 1]) PLACAS.push([s * .36, .10, .02], [s * .34, .55, .03], [s * .58, .33, 0], [s * .57, .80, 0]); PLACAS.push([0, .32, .115], [.03, .86, .07]);
const lava = (a, q) => {
  const p = a * LADO, v = parte(q); let d1 = 9, d2 = 9, qual = 0;
  PLACAS.forEach(([x, y, peso], i) => { for (const k of [-1, 0, 1]) { const d = hypot(p - x, v - y - k) - peso + (ruido(p * 9 + 40, v * 9, 9) - .5) * .05; if (d < d1) { d2 = d1; d1 = d; qual = i; } else if (d < d2) d2 = d; } });
  const f = d2 - d1, dentro = suaviza(.045, .16, f), aspero = ruido(p * 14 + 20, v * 14, 14) * .6 + ruido(p * 30 + 9, v * 30, 30) * .4;
  const t = 1 - suaviza(.022, .075, f), rocha = tinge(C.pedraFundo, C.pedra, dentro * (.45 + .55 * aspero) + acaso(qual, 3) * .18);
  const c = t > 0 ? tinge(rocha, tinge(C.brasa, C.brasaClara, 1 - f / .04), t) : rocha;
  return [dentro * .062 + aspero * .014 * dentro, ...c, t, mistura(.9, .72, aspero), 0];
};

const FILAS = 5;
const escama = (a, q, larg, filas = FILAS) => {
  const p = a * LADO, y = q * filas; let melhor = null;
  for (let k = 2; k >= 0; k--) {
    const fila = floor(y) + 1 - k, x = p / larg + (((fila % 2) + 2) % 2) * .5, col = Math.round(x), dx = (x - col) * 2, dy = y - fila + .55, ponta = 1.62 - abs(dx) ** 1.8 * 1.05;
    if (abs(dx) <= 1 && dy >= -1 && dy < ponta) { melhor = { dx, dy, resta: ponta - dy, col, fila }; break; }
  }
  return melhor || { dx: 1, dy: 0, resta: 0, col: 0, fila: 0 };
};
const floresta = (a, q, cabeca) => {
  const e = escama(a, q, .20), borda = suaviza(0, .22, e.resta), quilha = 1 - suaviza(0, .16, abs(e.dx)), sorteio = acaso(e.col, ((e.fila % FILAS) + FILAS) % FILAS);
  let c = tinge(C.folhaFundo, tinge(C.folha, C.folhaClara, .25 + sorteio * .5 + quilha * .3 - abs(a) * .3), .15 + .85 * borda), alt = .012 + .034 * (1 - limita(e.resta / 1.9)) * borda + quilha * .006, rude = .52;
  if (cabeca) return [alt * .7, ...c, 0, rude, 0];
  const v = parte(q), desvio = (parte(q - .5 - a * .20 - sin(a * 5) * .035 + .5) - .5), larg = .085 + sin(a * 7) * .012, t = abs(desvio) / larg;
  if (t < 1) {
    const casca = ruido(a * 9 + desvio * 30 + 30, desvio * 60 + 20, 999), alto = Math.sqrt(1 - t * t);
    if (alto * .10 > alt * .4) { c = tinge(C.cipoFundo, C.cipo, alto * .75 + casca * .45 - .15); alt = .015 + alto * .085 + casca * .008; rude = .85; }
  }
  for (const [fa, fv, giro, tam] of [[.62, .20, .7, .15], [-.66, .76, -2.5, .15], [.50, .93, 2.3, .10], [-.46, .36, -.7, .10]]) {
    let dy = v - fv; dy -= Math.round(dy); const dx = (a - fa) * LADO, u = dx * cos(giro) + dy * sin(giro), w = -dx * sin(giro) + dy * cos(giro), k = u / tam;
    if (abs(k) < 1) { const m = tam * .44 * (1 - k * k) * (1 - .25 * k), n = abs(w) / m; if (n < 1) { alt = .085 + .03 * (1 - n); c = tinge(C.broto, C.folha, 1 - suaviza(.0, .22, n)); if (n > .8) c = tinge(c, C.folhaFundo, .35); rude = .45; } }
  }
  return [alt, ...c, 0, rude, 0];
};

const nave = (a, q, cabeca) => {
  const p = abs(a) * LADO, v = parte(q * 2 + .55 * abs(a)), junta = min(v, 1 - v) * .5;
  let c = tinge(C.chapa, C.chapaFundo, .15 + v * .55 + suaviza(.5, 1, abs(a)) * .2), alt = .020 + .030 * (1 - v), rude = .42, metal = .65, luz = 0;
  if (junta < .022) { alt = .004; c = C.chapaFundo; rude = .8; }
  if (p > .13 && p < .24 && v > .42 && v < .62 && parte(v * 15) > .5) { c = C.chapaFundo; alt -= .012; }
  const faixa = min(p - .020, max(abs(v - .93) * .5 - .018, p - .19)), t = 1 - suaviza(-.004, .010, faixa);
  if (t > 0) { c = tinge(c, C.vermelho, t); luz = t; alt = mistura(alt, .030, t); metal = 0; }
  const w = parte(q * 2 + .10);
  if (!cabeca && abs(a) > .70 && abs(a) < 1.16 && w > .12 && w < .82) {
    const dentro = min((abs(a) - .70) * LADO, (1.16 - abs(a)) * LADO, (w - .12) * .5, (.82 - w) * .5), grade = min(abs(parte(w * 6) - .5), abs(parte(abs(a) * 9) - .5));
    alt = .058; luz = 0;
    if (dentro < .020) { c = C.moldura; rude = .35; metal = .8; } else { c = grade > .43 ? C.painelFundo : tinge(C.painel, C.painelFundo, (abs(a) - .7) * .8); rude = .18; metal = .15; }
  }
  return [alt, ...c, luz, rude, metal];
};

const PASSO_JOIA = .8;
const joia = (dx, dy, lx, ly) => { const d = abs(dx) / lx + abs(dy) / ly; if (d > 1.32) return null; if (d > 1) return { aro: true, alt: .072 }; const mesa = d < .42, lado = mesa ? .8 : (dx * -.6 + dy * -.8 > 0 ? 1 : .25) * .6 + .1; return { alt: .066 + (mesa ? .050 : .050 * (1 - d) / .58), c: tinge(C.ambar, C.ambarClaro, lado) }; };
const campea = (a, q, cabeca) => {
  const v = parte(q / PASSO_JOIA), p = a * LADO, w = parte(v + .5 - .22 * (1 - min(1, abs(a))) ), anel = min(w, 1 - w) * PASSO_JOIA;
  let faixa = 1 - suaviza(.085, .105, anel), alt = .014 + .040 * faixa, rude = mistura(.40, .24, faixa), luz = 0, metal = 1;
  const fy = parte(v * 6) - .5, fx = abs(p) - .20, fu = (fx * .8 + fy * .1333 * .8) / .085, fw = (fx * .6 - fy * .1333 * .8) / .034, folha = (1 - suaviza(.7, 1.05, hypot(fu, fw))) * (1 - faixa), haste = (1 - suaviza(.010, .018, abs(abs(p) - .145))) * (1 - faixa), ramo = cabeca ? 0 : max(folha, haste);
  let c = tinge(tinge(C.ouroVelho, C.ouroFundo, .62 - ramo * .62), C.ouro, max(faixa, ramo * .7) * (1 - (anel > .07 ? .5 : 0)));
  alt += ramo * .018;
  if (!cabeca) for (const j of [joia(p, (v - .5) * PASSO_JOIA, .105, .150), joia((abs(a) - .92) * LADO, (v - .5) * PASSO_JOIA, .070, .110)]) if (j) { alt = j.alt; if (j.aro) { c = C.ouro; rude = .2; metal = 1; } else { c = j.c; rude = .10; metal = 0; luz = .30; } }
  return [alt, ...c, luz, rude, metal];
};

const TRILHAS = [[.13, 0, .13, .30], [.13, .30, .26, .46], [.26, .46, .26, .72], [.26, .72, .13, .88], [.13, .88, .13, 1], [.40, .08, .40, .38], [.40, .38, .48, .50], [.40, .92, .40, .70], [.40, .70, .26, .60]];
const NOS = [[.40, .08, .040], [.48, .50, .046], [.40, .92, .040]];
const presente = (a, q) => {
  const p = abs(a) * LADO, v = parte(q), placa = parte(q + .32 * (1 - min(1, abs(a)) ** 1.3)), sobe = suaviza(0, .06, placa) * (1 - placa * .7);
  let c = tinge(C.solFundo, C.sol, .22 + sobe * .9 - suaviza(.7, 1.2, abs(a)) * .3), alt = .040 * sobe, luz = 0, rude = .30, metal = 1, d = 9;
  for (const t of TRILHAS) d = min(d, pontoNaLinha(p, v, ...t));
  let risco = 1 - suaviza(.013, .024, d);
  for (const [x, y, r] of NOS) { const e = hypot(p - x, v - y); if (e < r) { risco = e < r * .62 ? 1 : 0; alt += .014; if (!risco) c = C.solFundo; } }
  if (risco > 0) { c = tinge(c, C.ciano, risco); luz = risco * .95; alt -= .012 * risco; metal = 1 - risco; }
  return [alt, ...c, luz, rude, metal];
};

// Perfis da cabeça: [posição do pescoço (0) ao focinho (1), meia largura, altura]
const VIBORA = [[0, .37, .54], [.16, .39, .57], [.36, .49, .60], [.52, .465, .57], [.70, .34, .46], [.86, .245, .35], [1, .17, .26]];
const REDONDA = [[0, .37, .54], [.18, .39, .57], [.42, .47, .62], [.62, .45, .58], [.80, .36, .46], [.92, .27, .36], [1, .19, .26]];
const CABINE = [[0, .37, .52], [.14, .46, .56], [.34, .47, .60], [.56, .40, .58], [.76, .29, .44], [.90, .20, .32], [1, .13, .22]];
const ELMO = [[0, .37, .54], [.12, .44, .60], [.36, .475, .63], [.58, .42, .58], [.78, .30, .45], [.90, .21, .34], [1, .13, .24]];

const olho = (a, k, o) => { const dx = (abs(a) - o.a) * .62, dy = (k - o.k) * 1.12, u = dx * cos(o.giro) + dy * sin(o.giro), w = -dx * sin(o.giro) + dy * cos(o.giro); return hypot(u / o.lx, w / o.ly); };
const comOlhos = (pele, o) => (a, k) => {
  const s = pele(a, k), e = olho(a, k, o);
  if (e > 1.55) return s;
  if (e > 1) { const t = 1 - suaviza(1, 1.55, e); s[0] += .045 * t; for (let i = 1; i < 4; i++) s[i] *= 1 - .45 * t; return s; }
  const fenda = abs((abs(a) - o.a) * .62 * cos(o.giro) + (k - o.k) * 1.12 * sin(o.giro)) / o.lx < (o.fenda || 0) * Math.sqrt(1 - e * e);
  return [.055 + .035 * Math.sqrt(1 - e * e), ...(fenda ? [.004, .004, .006] : tinge(o.cor, o.borda || o.cor, e ** 3)), fenda ? 0 : o.luz, .08, 0];
};
const narinas = (pele, tom) => (a, k) => { const s = pele(a, k), d = hypot((abs(a) - .34) * .22, (k - .93) * 1.1); if (d < .035) { const t = 1 - suaviza(.016, .035, d); s[0] -= .02 * t; for (let i = 0; i < 3; i++) s[i + 1] = mistura(s[i + 1], tom[i], t); s[4] *= 1 - t; } return s; };
const COMPRIDA = 1.12;

const cabecaRoxa = narinas(comOlhos((a, k) => {
  const placa = 1 - suaviza(0, .5, abs(a) + (1 - k) * .12), s = roxa(a, .62 + (1 - k) * .20);
  const e = escama(a, (1 - k) * 1.1, .115, 9), borda = suaviza(0, .35, e.resta);
  let c = tinge(C.roxoFundo, tinge(C.roxo, C.roxoClaro, placa * .8 + (1 - k) * .1), .62 + .38 * borda), alt = placa * .040 + borda * .008, luz = 0; c = tinge(c, C.roxoFundo, suaviza(.5, 1.05, abs(a)) * .8);
  for (const [pa, pk, r] of [[.66, .40, .060], [.60, .28, .040], [.55, .19, .028]]) { const d = hypot((abs(a) - pa) * .62, (k - pk) * COMPRIDA), t = 1 - suaviza(r * .72, r, d); if (t > 0) { c = tinge(c, C.lilas, t); luz = t * .75; alt += .025 * t; } }
  return [alt, ...c, luz, s[5], 0];
}, { a: .50, k: .60, lx: .080, ly: .130, giro: -.45, cor: C.lilas, borda: C.roxoClaro, luz: .55, fenda: .22 }), C.roxoFundo);

const cabecaLava = narinas(comOlhos((a, k) => {
  const s = lava(a * .92, .78 - k * 1.05), topo = 1 - suaviza(.14, .30, abs(a) + abs(k - .62) * .4);
  if (topo > 0) { const g = ruido(a * 12 + 9, k * 16, 99); const c = tinge(C.pedraFundo, C.pedra, .5 + .5 * g); for (let i = 0; i < 3; i++) s[i + 1] = mistura(s[i + 1], c[i], topo); s[4] *= 1 - topo; s[0] = mistura(s[0], .07 + g * .01, topo); }
  return s;
}, { a: .50, k: .60, lx: .080, ly: .130, giro: -.45, cor: C.brasaClara, borda: C.brasa, luz: .9, fenda: .24 }), C.pedraFundo);

const cabecaFloresta = narinas(comOlhos((a, k) => floresta(a * .95, 1.02 - k * COMPRIDA * .92, true), { a: .56, k: .62, lx: .080, ly: .105, giro: -.35, cor: cor(0xffb21a), borda: cor(0xe06a00), luz: .35, fenda: .26 }), C.folhaFundo);

const cabecaNave = (a, k) => {
  const s = nave(a, .30 + (1 - k) * 1.0, true), p = abs(a) * .62, vx = p / (.155 - abs(k - .60) * .28), vy = abs(k - .60) / .20;
  if (s[4] > 0 && k > .34) { [s[1], s[2], s[3]] = C.chapa; s[4] = 0; s[6] = .65; }
  if (vy < 1.12 && vx < 1.25 && vx > 0) {
    if (vy < 1 && vx < 1) { const reflexo = suaviza(.2, .9, (1 - k) * .7 + (a < 0 ? .45 : .1)); return [.075, ...tinge(cor(0x14324a), cor(0x8fd0ee), reflexo * .8), .06, .06, .1]; }
    return [.085, ...C.moldura, 0, .3, .9];
  }
  const f = hypot((abs(a) - .66) * .62, (k - .74) * .55); if (f < .055) return [.07, ...C.vermelho, 1, .2, 0];
  if (abs(abs(a) - .52) < .035 && k < .8 && k > .2) { s[0] -= .02; [s[1], s[2], s[3]] = C.chapaFundo; }
  if (abs(a) > .74 && abs(a) < 1.14 && k > .10 && k < .40) { const d = min(abs(a) - .74, 1.14 - abs(a)) * .62, e = min(k - .10, .40 - k) * 1.1; return min(d, e) < .022 ? [.06, ...C.moldura, 0, .35, .8] : [.06, ...(min(abs(parte(k * 20) - .5), abs(parte(abs(a) * 9) - .5)) > .43 ? C.painelFundo : C.painel), 0, .18, .15]; }
  return s;
};

const cabecaCampea = comOlhos((a, k) => {
  const s = campea(a, (1 - k) * .8 + .1, true), j = joia(a * .60, (k - .56) * COMPRIDA, .13, .21), viga = abs(abs(a) - (.30 + (1 - k) * .42)) * .6;
  if (viga < .035 && k > .15) { s[0] = .07; [s[1], s[2], s[3]] = C.ouro; s[5] = .2; }
  if (j) return j.aro ? [.085, ...C.ouro, 0, .2, 1] : [j.alt + .02, ...j.c, .32, .08, 0];
  return s;
}, { a: .70, k: .66, lx: .055, ly: .100, giro: -.4, cor: C.ambar, borda: C.ambar, luz: .6 });

const cabecaPresente = narinas(comOlhos((a, k) => {
  const p = abs(a) * .60, sobe = 1 - suaviza(.05, .55, abs(a)); let c = tinge(C.solFundo, C.sol, .4 + sobe * .7 - suaviza(.7, 1.2, abs(a)) * .3), alt = .04 * sobe, luz = 0, metal = 1, d = 9;
  const y = 1 - k; for (const t of [[0, .10, 0, .34], [0, .34, .12, .52], [.12, .52, .12, 1], [0, .26, .12, .40], [.12, .40, .20, .62], [.20, .62, .20, .80]]) d = min(d, pontoNaLinha(p, y, ...t));
  const n = hypot(p - .43, (y - .60) * 1.1), risco = max(1 - suaviza(.012, .024, d), 1 - suaviza(.032, .044, n)); if (risco > 0) { c = tinge(c, C.ciano, risco); luz = risco * .95; metal = 1 - risco; alt -= .01 * risco; }
  return [alt, ...c, luz, .28, metal];
}, { a: .50, k: .60, lx: .080, ly: .130, giro: -.45, cor: C.ciano, borda: cor(0x0d8f9c), luz: .8, fenda: .22 }), C.solFundo);

export const SKINS = [
  { corpo: roxa, passo: 1, cabeca: cabecaRoxa, perfil: VIBORA, brilho: 1.1 },
  { corpo: lava, passo: 1, cabeca: cabecaLava, perfil: VIBORA, brilho: 1.7 },
  { corpo: floresta, passo: 1, cabeca: cabecaFloresta, perfil: REDONDA, brilho: .8 },
  { corpo: nave, passo: 1, cabeca: cabecaNave, perfil: CABINE, brilho: 1.7 },
  { corpo: campea, passo: PASSO_JOIA, cabeca: cabecaCampea, perfil: ELMO, brilho: .9, tom: .72 },
  { corpo: presente, passo: 1, cabeca: cabecaPresente, perfil: VIBORA, brilho: 1.1, tom: .58 },
];

const VOLTA = 1.25, BASE = .20;
const secao = (a, larg, alt, relevo) => { const g = a * PI / 2, s = sin(g), c = cos(g), x = larg * sign(s) * abs(s) ** .92, y = BASE + (alt - BASE) * sign(c) * abs(c) ** .92, m = hypot(s / larg, c / alt); return [x + relevo * s / larg / m, y + relevo * c / alt / m]; };
const noPerfil = (perfil, k, qual) => { let i = 0; while (i < perfil.length - 2 && k > perfil[i + 1][0]) i++; const a = perfil[i], b = perfil[i + 1], t = suaviza(0, 1, (k - a[0]) / (b[0] - a[0])) * .5 + limita((k - a[0]) / (b[0] - a[0])) * .5; return mistura(a[qual], b[qual], t); };

// `t` vai de 0 a 1 no comprimento da peça; devolve a posição do ponto com o eixo z apontando para o rabo
const pontoCorpo = skin => (a, t) => { const s = skin.corpo(a, t * skin.passo); return [secao(a, .355, .50, s[0]), t * skin.passo, s]; };
const pontoCabeca = skin => (a, t) => {
  const k = 1 - (1 - t) ** 1.6, ponta = Math.sqrt(max(0, 1 - max(0, (k - .86) / .14) ** 2)), s = skin.cabeca(a, k), some = suaviza(0, .06, k);
  return [secao(a, max(.001, noPerfil(skin.perfil, k, 1) * ponta), BASE + (noPerfil(skin.perfil, k, 2) - BASE) * (.25 + .75 * ponta), s[0] * ponta * (.4 + .6 * some)), .06 - k * (COMPRIDA + .06), s];
};

// Dois mapas por peça: cor com brilho próprio, e normal com aspereza e metal juntos no quarto canal
function mapas(ponto, L, A, repete) {
  const pos = new Float32Array(L * A * 3), corMapa = new Uint8Array(L * A * 4), forma = new Uint8Array(L * A * 4), extra = new Uint8Array(L * A * 4), byte = v => limita(v) * 255 + .5;
  for (let j = 0; j < A; j++) for (let i = 0; i < L; i++) {
    const [[x, y], z, s] = ponto(((i + .5) / L * 2 - 1) * VOLTA, (j + .5) / A), o = j * L + i;
    pos.set([x, y, z], o * 3);
    corMapa.set([byte(s[1] ** (1 / 2.2)), byte(s[2] ** (1 / 2.2)), byte(s[3] ** (1 / 2.2)), 255], o * 4);
    extra.set([byte(s[4]), byte(s[5]), byte(s[6]), 255], o * 4);
  }
  const comprimento = ponto(0, 1)[1] - ponto(0, 0)[1];
  for (let j = 0; j < A; j++) for (let i = 0; i < L; i++) {
    const o = (j * L + i) * 4, e = (j * L + max(0, i - 1)) * 3, d = (j * L + min(L - 1, i + 1)) * 3;
    let ja = j - 1, jb = j + 1, za = 0, zb = 0; if (repete) { if (ja < 0) { ja += A; za = -comprimento; } if (jb >= A) { jb -= A; zb = comprimento; } } else { ja = max(0, ja); jb = min(A - 1, jb); }
    const c = (ja * L + i) * 3, b = (jb * L + i) * 3, ux = pos[d] - pos[e], uy = pos[d + 1] - pos[e + 1], uz = pos[d + 2] - pos[e + 2], vx = pos[b] - pos[c], vy = pos[b + 1] - pos[c + 1], vz = pos[b + 2] + zb - pos[c + 2] - za;
    let nx = vy * uz - vz * uy, ny = vz * ux - vx * uz, nz = vx * uy - vy * ux; const m = (hypot(nx, ny, nz) || 1) * (repete || comprimento > 0 ? 1 : -1);
    forma.set([byte(nx / m * .5 + .5), byte(ny / m * .5 + .5), byte(nz / m * .5 + .5), 255], o);
  }
  return { L, A, cor: corMapa, forma, extra };
}
function malha(ponto, L, A) {
  const pos = [], uv = [], ind = [];
  for (let j = 0; j <= A; j++) for (let i = 0; i <= L; i++) { const [[x, y], z] = ponto((i / L * 2 - 1) * VOLTA, j / A); pos.push(x, y, z); uv.push(i / L, j / A); if (i < L && j < A) { const o = j * (L + 1) + i; ind.push(o, o + L + 1, o + 1, o + 1, o + L + 1, o + L + 2); } }
  return { pos, uv, ind };
}
export function modela(i) {
  const skin = SKINS[i], corpo = pontoCorpo(skin), cabeca = pontoCabeca(skin);
  return { passo: skin.passo, brilho: skin.brilho, tom: skin.tom ?? 1, corpo: { ...malha(corpo, 26, 18), mapas: mapas(corpo, 192, 256, true) }, cabeca: { ...malha(cabeca, 40, 44), mapas: mapas(cabeca, 224, 256, false) } };
}
