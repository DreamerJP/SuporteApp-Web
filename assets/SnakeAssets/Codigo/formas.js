import { acaso, fractal, limita, suaviza } from './contas.js';

const { sin, cos, abs, floor, PI } = Math, cor = hex => [16, 8, 0].map(n => (hex >> n & 255) / 255);
const veia = (x, y, z) => 1 - abs(fractal(x, y, z, 3) * 2 - 1);
const rampa = (t, ...cores) => { const p = limita(t) * (cores.length - 1), i = Math.min(cores.length - 2, floor(p)), f = p - i; return cores[i].map((v, k) => v + (cores[i + 1][k] - v) * f); };

// Cada mundo recebe o ponto na esfera e devolve [relevo, r, g, b, brilho próprio]
const TERRA = [cor(0x0c3f9e), cor(0x1e78d8)], VERDE = [cor(0x2f8a34), cor(0x8fae4a)], AREIA = cor(0xd9bd7a), NUVEM = cor(0xffffff);
const MUNDOS = [
  (x, y, z) => { const t = fractal(x * 1.5 + 3, y * 1.5, z * 1.5, 5), n = fractal(x * 2.6 + 20, y * 4.2, z * 2.6, 4), chao = t > .53; let c = chao ? rampa((t - .53) * 6, ...VERDE, AREIA) : rampa(t / .53 * 1.3 - .3, ...TERRA); if (abs(y) > .86) c = NUVEM; const v = suaviza(.56, .66, n); return [chao ? .015 : 0, ...c.map((k, i) => k + (NUVEM[i] - k) * v), 0]; },
  (x, y, z) => { const t = fractal(x * 2 + 9, y * 2, z * 2, 5); return [(t - .5) * .10, ...(abs(y) > .93 ? cor(0xf2e4d8) : rampa(t * 1.7 - .35, cor(0x7a2e14), cor(0xc65a2a), cor(0xe89a62))), 0]; },
  (x, y, z) => { const v = veia(x * 1.6 + 4, y * 1.6, z * 1.6), t = suaviza(.90, .97, v), g = fractal(x * 4, y * 4, z * 4, 4); return [(g - .5) * .20 - t * .05, ...(t > .1 ? rampa(t, cor(0xc02a05), cor(0xff6a10), cor(0xffc848)) : rampa(g * 1.5 - .3, cor(0x1d1719), cor(0x5a4a48))), t]; },
  (x, y, z) => { const g = fractal(x * 2.4 + 8, y * 2.4, z * 2.4, 3), f = floor(g * 9) / 9, v = suaviza(.93, .99, veia(x * 2.2, y * 2.2, z * 2.2)); return [(f - .5) * .26, ...rampa(f * 1.7 - .4 + v * .5, cor(0x5f93c8), cor(0xb9dcf5), cor(0xffffff)), 0]; },
  (x, y, z) => { const t = fractal(x * 2.2 + 1, y * 3, z * 2.2, 4), i = suaviza(.62, .66, t), c = fractal(x * 5, y * 5 + 4, z * 5, 2); return [i * .05, ...(i > .3 ? (c > .5 ? cor(0xf08aa0) : cor(0xf4d9a0)) : rampa(t * 1.6 - .25, cor(0x05606e), cor(0x14a5b0), cor(0x7ce8e0))), 0]; },
  (x, y, z) => { const g = fractal(x * 4.5 + 2, y * 4.5, z * 4.5, 3), v = suaviza(.90, .97, veia(x * 1.4 + 7, y * 1.4, z * 1.4)); return [(g - .4) * .28 * (1 - v), ...(v > .4 ? cor(0x35d0b0) : rampa(g * 1.7 - .4, cor(0x123d14), cor(0x2f7d24), cor(0x86c440))), v * .5]; },
  (x, y, z) => { const o = sin(y * 13 + fractal(x * 2, y * 2, z * 2, 3) * 7) * .5 + .5, g = fractal(x * 3 + 6, y * 3, z * 3, 4); return [(g - .5) * .12, ...rampa(o * .6 + g * .5 - .05, cor(0xa8682a), cor(0xe0aa55), cor(0xf8e0a0)), 0]; },
];

const desloca = (pontos, relevo) => { for (let n = 0; n < pontos.length; n += 3) { const [x, y, z] = pontos.subarray(n, n + 3), r = 1 + relevo(x, y, z); pontos[n] = x * r; pontos[n + 1] = y * r; pontos[n + 2] = z * r; } return pontos; };
// `pontos` são os vértices de uma esfera de raio 1, que voltam com o relevo
export function pintaMundo(i, pontos) {
  const L = 128, A = 64, mapa = new Uint8Array(L * A * 4), brilho = new Uint8Array(L * A * 4), mundo = MUNDOS[i];
  for (let j = 0; j < A; j++) for (let k = 0; k < L; k++) { const f = (k + .5) / L * PI * 2, t = (1 - (j + .5) / A) * PI, s = mundo(-cos(f) * sin(t), cos(t), sin(f) * sin(t)), o = (j * L + k) * 4; for (let n = 0; n < 3; n++) { mapa[o + n] = limita(s[n + 1]) * 255; brilho[o + n] = limita(s[n + 1] * s[4]) * 255; } mapa[o + 3] = brilho[o + 3] = 255; }
  return { L, A, mapa, brilho, pontos: desloca(pontos, (x, y, z) => mundo(x, y, z)[0]) };
}

const rocha = i => {
  const crateras = Array.from({ length: 9 }, (_, k) => { const y = acaso(i, k, 1) * 2 - 1, a = acaso(i, k, 2) * PI * 2, r = Math.sqrt(1 - y * y); return [r * cos(a), y, r * sin(a), .16 + acaso(i, k, 3) ** 2 * .42]; });
  return (x, y, z) => {
    let h = (fractal(x * 1.1 + i * 9, y * 1.1, z * 1.1, 2) - .5) * .85 + (fractal(x * 3.2, y * 3.2 + i * 5, z * 3.2, 4) - .5) * .30;
    for (const [a, b, c, r] of crateras) { const d = Math.hypot(x - a, y - b, z - c) / r; if (d < 1.5) h += r * (d < 1 ? (d * d - 1) * .34 + .07 : .07 * (1 - suaviza(1, 1.5, d))); }
    return h;
  };
};
export function pintaRocha(i, tamanhos) {
  const f = rocha(i), L = 160, A = 80, cor = new Uint8Array(L * A * 4), relevo = new Uint8Array(L * A * 4);
  for (let j = 0; j < A; j++) for (let k = 0; k < L; k++) { const u = (k + .5) / L * PI * 2, t = (1 - (j + .5) / A) * PI, x = -cos(u) * sin(t), y = cos(t), z = sin(u) * sin(t), o = j * L + k, h = f(x, y, z), fino = fractal(x * 9, y * 9, z * 9 + i, 3), c = limita(.40 + h * .75 + (fino - .5) * .55); cor.set([c * 255, c * 236, c * 214, 255], o * 4); const v = limita(.5 + h * .5 + (fino - .5) * .10) * 255; relevo.set([v, v, v, 255], o * 4); }
  return { L, A, cor, relevo, tamanhos: tamanhos.map(p => desloca(p, f)) };
}
