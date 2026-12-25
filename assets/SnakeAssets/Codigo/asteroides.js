import * as T from 'three';
import { MEIO, cena, semMovimento, toque } from './cena.js';
import { acaso, limita } from './contas.js';
import { pinta } from './oficina.js';

const FORMAS = 4, MALHAS = toque ? [[8, 6], [13, 9], [18, 12]] : [[9, 7], [16, 11], [24, 16]];
const grupos = [];
export async function montaAsteroides(i) {
  const esferas = MALHAS.map(m => new T.SphereGeometry(1, ...m)), { L, A, cor, relevo, tamanhos } = await pinta('rocha', i, esferas.map(g => g.attributes.position.array));
  const textura = (d, espaco) => { const t = new T.DataTexture(d, L, A); if (espaco) t.colorSpace = espaco; t.wrapS = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; };
  const material = new T.MeshStandardMaterial({ map: textura(cor, T.SRGBColorSpace), bumpMap: textura(relevo), bumpScale: 4, roughness: .95, envMapIntensity: .12 });
  for (const [porte, g] of esferas.entries()) {
    const lista = pedras.filter(p => p.forma === i && p.porte === porte); g.setAttribute('position', new T.BufferAttribute(tamanhos[porte], 3));
    g.computeVertexNormals();
    const malha = new T.InstancedMesh(g, material, lista.length); malha.frustumCulled = false; malha.castShadow = porte > 0 && !toque; malha.receiveShadow = true;
    lista.forEach((r, n) => malha.setColorAt(n, r.cor)); cena.add(malha); grupos.push({ malha, lista });
  }
}

// O cinturão: uma fila cerrada encostada no tabuleiro, que esconde a cobra na travessia, e pedras cada vez mais raras para fora
let sorte = 1; const s = (a = 0, b = 1) => a + (b - a) * acaso(sorte++, 5, 9);
const pedras = [];
function poe(lado, u, d, y, r) {
  if (d > 1.7 && lado % 2 && Math.abs(u) < 4) return;
  const f = 1 - limita((d - .8) / 4) * .7, tom = s(.75, 1.1) * f, [x, z] = [[u, -MEIO - d], [MEIO + d, u], [-u, MEIO + d], [-MEIO - d, -u]][lado];
  pedras.push({ x, y, z, forma: Math.floor(s(0, FORMAS)), porte: r < .17 ? 0 : r < .34 ? 1 : 2, cor: new T.Color(tom * s(.96, 1.08), tom, tom * s(.88, 1)), escala: new T.Vector3(r * s(.85, 1.12), r * s(.8, 1), r * s(.85, 1.12)), eixo: new T.Vector3(s(-1, 1), s(-1, 1), s(-1, 1)).normalize(), fase: s(0, 6.3), giro: s(.04, .16) * (s() < .5 ? -1 : 1) });
}
for (let lado = 0; lado < 4; lado++) {
  for (let u = -MEIO - .3; u < MEIO + .5; u += s(.34, .62)) { const r = .20 + .30 * s() ** 1.7; poe(lado, u, r * 1.15 + s(.04, .26), s(.15, .5), r); }
  for (let u = -MEIO - 1; u < MEIO + 1; u += s(.5, 1.5)) poe(lado, u, s(.8, 1.5), s(-.7, 0), .16 + .5 * s() ** 1.8);
  for (let k = 0; k < 110; k++) { const d = .15 + s() ** 1.7 * 3; poe(lado, s(-MEIO - d, MEIO + d), d, s(-.6, .7), s(.035, .13)); }
  for (let k = 0; k < 16; k++) { const d = 1.5 + s() ** 1.6 * 4; poe(lado, s(-MEIO - d, MEIO + d), d, s(-2, 0), s(.17, .30)); }
}

const m = new T.Matrix4(), q = new T.Quaternion(), v = new T.Vector3();
// Em `perto` 0 o cinturão está aberto, longe do menu; em 1, fechado em volta do tabuleiro
export function atualizaAsteroides(agora, perto) {
  const abre = 1 + (1 - perto) * 1.1;
  for (const { malha, lista } of grupos) {
    malha.visible = perto > 0; if (!perto) continue;
    lista.forEach((p, i) => malha.setMatrixAt(i, m.compose(v.set(p.x * abre, p.y, p.z * abre), q.setFromAxisAngle(p.eixo, p.fase + (semMovimento ? 0 : agora * p.giro)), p.escala)));
    malha.instanceMatrix.needsUpdate = true;
  }
}
export const TOTAL_ASTEROIDES = FORMAS;
