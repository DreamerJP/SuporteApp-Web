const { sin, floor } = Math;
export const limita = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const suaviza = (a, b, v) => { const t = limita((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const acaso = (i, j, k) => { const s = sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return s - floor(s); };
const ruido = (x, y, z) => { const i = floor(x), j = floor(y), k = floor(z), u = suaviza(0, 1, x - i), v = suaviza(0, 1, y - j), w = suaviza(0, 1, z - k), m = (a, b, t) => a + (b - a) * t, p = d => m(m(acaso(i, j, k + d), acaso(i + 1, j, k + d), u), m(acaso(i, j + 1, k + d), acaso(i + 1, j + 1, k + d), u), v); return m(p(0), p(1), w); };
export const fractal = (x, y, z, n) => { let s = 0, a = .5, f = 1; for (let i = 0; i < n; i++) { s += ruido(x * f + i * 7, y * f + i * 13, z * f + i * 3) * a; f *= 2.1; a *= .5; } return s / (1 - .5 ** n); };
