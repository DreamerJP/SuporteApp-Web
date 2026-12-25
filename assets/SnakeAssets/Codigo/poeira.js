import * as T from 'three';
import { cena, medida, quadro } from './cena.js';

const N = 260, pos = new Float32Array(N * 3).fill(-50), tom = new Float32Array(N * 3), tam = new Float32Array(N), graos = Array.from({ length: N }, () => ({ vida: 0 })), escala = { value: 1 };
const g = new T.BufferGeometry(); for (const [n, d, k] of [['position', pos, 3], ['tom', tom, 3], ['tam', tam, 1]]) g.setAttribute(n, new T.BufferAttribute(d, k).setUsage(T.DynamicDrawUsage));
const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { escala },
  vertexShader: 'attribute vec3 tom; attribute float tam; uniform float escala; varying vec3 c; void main() { c = tom; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = tam * escala; }',
  fragmentShader: 'varying vec3 c; void main() { vec2 p = gl_PointCoord - .5; float r = length(p) * 2.; if (r > 1.) discard; gl_FragColor = vec4(c * (.75 - dot(p, vec2(.7)) * .9), 1. - smoothstep(.7, 1., r));\n#include <colorspace_fragment>\n}' });
const pontos = new T.Points(g, m); pontos.frustumCulled = false; cena.add(pontos);

let proximo = 0; const c = new T.Color();
export function levanta(x, z, cores, n, { forca = 1.6, tamanho = .10, rumo = null } = {}) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = forca * (.35 + Math.random() * .65), k = proximo; proximo = (proximo + 1) % N;
    Object.assign(graos[k], { vida: 1, vx: Math.cos(a) * v + (rumo ? rumo.x * forca : 0), vz: Math.sin(a) * v + (rumo ? rumo.y * forca : 0), vy: Math.random() * .8, tam: tamanho * (.5 + Math.random() * .8) });
    pos.set([x, .3, z], k * 3); c.set(cores[Math.floor(Math.random() * cores.length)]); tom.set([c.r, c.g, c.b], k * 3);
  }
}
export function atualizaPoeira(dt) {
  escala.value = quadro.casa * medida.densidade;
  graos.forEach((p, i) => { if (p.vida <= 0) return; const k = i * 3; p.vida -= dt * 1.25; const f = Math.exp(-1.6 * dt); p.vx *= f; p.vz *= f; pos[k] += p.vx * dt; pos[k + 1] += p.vy * dt; pos[k + 2] += p.vz * dt; tam[i] = p.vida > 0 ? p.tam * Math.min(1, p.vida * 1.6) : 0; });
  for (const a of Object.values(g.attributes)) a.needsUpdate = true;
}
