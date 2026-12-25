import * as T from 'three';
import { acaso, fractal } from './contas.js';

export const GLSL_RUIDO = `
  float sorte(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float ruido(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(sorte(i), sorte(i + vec3(1, 0, 0)), f.x), mix(sorte(i + vec3(0, 1, 0)), sorte(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(sorte(i + vec3(0, 0, 1)), sorte(i + vec3(1, 0, 1)), f.x), mix(sorte(i + vec3(0, 1, 1)), sorte(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
  float graoDe(vec3 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * ruido(p); p = p * 2.07 + 3.1; a *= .55; } return s; }`;
// Relevo miúdo calculado na tela, a partir de `grao`
export const GLSL_RELEVO = 'vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1) * faceDirection; normal = normalize(abs(det) * normal - sign(det) * RELEVO * (dFdx(grao) * r1 + dFdy(grao) * r2));';

// Pedra solta. `brasa` é a cor que ela emite do lado de `rumo`
export function pedra(raio, semente, { cor = 0x6d6257, brasa = 0, rumo = [0, 0, -1], detalhe = 9 } = {}) {
  const g = new T.IcosahedronGeometry(1, detalhe), p = g.attributes.position, v = new T.Vector3();
  const cortes = Array.from({ length: 7 }, (_, i) => [new T.Vector3(acaso(semente, i, 1) - .5, acaso(semente, i, 2) - .5, acaso(semente, i, 3) - .5).normalize(), .74 + acaso(semente, i, 4) * .16]);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); let r = 1 + (fractal(v.x * 1.6 + semente, v.y * 1.6, v.z * 1.6, 3) - .5) * .5; for (const [n, d] of cortes) { const k = v.dot(n); if (k * r > d) r = d / k; } v.multiplyScalar(r * raio); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals();
  const m = new T.MeshStandardMaterial({ color: cor, roughness: .9, envMapIntensity: .35 }), quente = new T.Color(brasa), frente = new T.Vector3(...rumo).normalize();
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { quente: { value: quente }, frente: { value: frente }, raio: { value: raio } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 lugarV;').replace('#include <begin_vertex>', '#include <begin_vertex>\nlugarV = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 lugarV; uniform vec3 quente, frente; uniform float raio;${GLSL_RUIDO}`)
      .replace('#include <color_fragment>', 'float grao = graoDe(lugarV / raio * 3.5); diffuseColor.rgb *= .35 + 1.3 * grao;').replace('#include <normal_fragment_maps>', GLSL_RELEVO.replace('RELEVO', '.10'))
      .replace('#include <emissivemap_fragment>', 'float arde = dot(lugarV / raio, frente) * .5 + .5 + (.5 - grao) * 1.5; totalEmissiveRadiance += quente * (smoothstep(.55, 1.25, arde) * 1.5 + smoothstep(.95, 1.35, arde) * 1.6);');
  };
  m.customProgramCacheKey = () => 'pedra';
  return new T.Mesh(g, m);
}
