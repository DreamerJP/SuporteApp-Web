import * as T from 'three';
import { MEIO, cena, sol } from './cena.js';
import { limita } from './contas.js';
import { pinta } from './oficina.js';

const { sin } = Math;
export const RESTOS = [[0x1e78d8, 0x4fa040], [0xc65a2a, 0xe89a62], [0xff6a10, 0x5a4a48], [0xb9dcf5, 0xffffff], [0x14a5b0, 0xf08aa0], [0x2f7d24, 0x86c440], [0xe0aa55, 0xf8e0a0]];
const RIMA = [0x7fc0ff, 0xffa070, 0xff8a40, 0xe0f4ff, 0x80f0ff, 0xa0f0a0, 0xffe0a0];

export const modelos = [];
export async function montaPlaneta(i) {
  const g = new T.SphereGeometry(1, 48, 32), { L, A, mapa, brilho, pontos } = await pinta('mundo', i, g.attributes.position.array);
  const textura = d => { const t = new T.DataTexture(d, L, A); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; };
  g.setAttribute('position', new T.BufferAttribute(pontos, 3)); g.computeVertexNormals();
  const m = new T.MeshStandardMaterial({ map: textura(mapa), emissiveMap: textura(brilho), emissive: 0xffffff, emissiveIntensity: 1.3, envMapIntensity: .10, roughness: i === 0 || i === 3 || i === 4 ? .42 : .85 });
  const borda = new T.Color(RIMA[i]);
  m.onBeforeCompile = s => { s.uniforms.borda = { value: borda }; s.uniforms.rumoSol = { value: sol.position.clone().normalize() }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 borda, rumoSol;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat contra = 1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.); float dia = smoothstep(-.30, .55, dot(normal, (viewMatrix * vec4(rumoSol, 0.)).xyz)); totalEmissiveRadiance += borda * contra * contra * contra * .6 * dia;').replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight * .28 + totalEmissiveRadiance * .72, outgoingLight, dia);\n#include <opaque_fragment>'); };
  modelos[i] = { geometria: g, material: m };
}
export const TOTAL_PLANETAS = RIMA.length;

const vivos = new Map(), RAIO = .46, DURA_ENGOLIR = .42;
export function atualizaPlanetas(dt, jogo, agora) {
  for (const p of jogo.planetas) if (!vivos.has(p)) {
    const { geometria, material } = modelos[p.tipo], malha = new T.Mesh(geometria, material);
    malha.castShadow = malha.receiveShadow = true; malha.rotation.set(1.15 + Math.random() * .25, Math.random() * 6, 0);
    cena.add(malha); vivos.set(p, { malha, cresce: 0, fase: Math.random() * 6 });
  }
  for (const [p, v] of vivos) {
    if (v.engolido === undefined && !jogo.planetas.includes(p)) { if (p.comido) v.engolido = 0; else { cena.remove(v.malha); vivos.delete(p); continue; } }
    v.cresce = Math.min(1, v.cresce + dt * 2.6);
    let r = RAIO * (1 - (1 - v.cresce) ** 3), y = .50 + sin(agora * 1.3 + v.fase) * .035;
    // Some só quando o focinho chega nele: o jogo conta o planeta como comido um pouco antes de a cabeça alcançar a casa
    if (v.engolido !== undefined) { v.engolido += jogo.pausado ? 0 : dt / .105; const t = limita((v.engolido - .15) / DURA_ENGOLIR); r *= 1 - t * t; y *= 1 - t * .4; if (t >= 1) { cena.remove(v.malha); vivos.delete(p); continue; } }
    v.malha.position.set(p.x + .5 - MEIO, y, p.y + .5 - MEIO); v.malha.scale.setScalar(r); v.malha.rotateY(dt * .35);
  }
}
export function limpaPlanetas() { for (const v of vivos.values()) cena.remove(v.malha); vivos.clear(); }
