import * as T from 'three';
import { acaso, limita } from './contas.js';
import { MEIO, cena, gl, semMovimento, sol } from './cena.js';
import { GLSL_RUIDO, pedra } from './rocha.js';

const { sin, cos, PI } = Math;
export const CORES = { turbo: 0xff6a1f, escudo: 0x3d9bff, pontos: 0xffc02e };
const deitado = g => g.rotateX(-PI / 2), hora = { value: 0 };
const energia = (geometria, vertex, fragment) => new T.Mesh(geometria, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { hora }, vertexShader: vertex, fragmentShader: `uniform float hora;${GLSL_RUIDO}\n${fragment}` }));

// Cometa: a pedra em brasa na frente e a cauda, uma folha de fogo que corre para trás
function cometa() {
  const g = new T.Group(), rocha = pedra(.215, 3, { cor: 0x7a6552, brasa: 0xff6a00, rumo: [0, .5, -1] });
  const cauda = energia(deitado(new T.PlaneGeometry(1, 1.36, 1, 1)), 'varying vec2 p; void main() { p = vec2(uv.x * 2. - 1., 1. - uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', `varying vec2 p; void main() {
    float z = (p.y - .30) / .70, n = graoDe(vec3(p.x * 3.4, p.y * 3.2 - hora * 3.2, hora * .7)), fino = graoDe(vec3(p.x * 9., p.y * 5. - hora * 5.5, 4. + hora));
    float frente = length(vec2(p.x, (p.y - .30) * 2.72)), x = p.x + (n - .5) * .55 * clamp(z, 0., 1.);
    float corpo = z < 0. ? 1. - smoothstep(.40, .56 + (n - .5) * .08, frente) : (1. - smoothstep(mix(.40, .03, clamp(z, 0., 1.)), mix(.56, .12, clamp(z, 0., 1.)), abs(x))) * (1. - smoothstep(.25, 1., z + (.5 - fino) * .7));
    float t = clamp(corpo * (1.15 - max(0., z) * .55) * (.55 + .8 * fino), 0., 1.);
    vec3 c = mix(vec3(.75, .06, .01), vec3(1., .34, .03), smoothstep(.05, .45, t)); c = mix(c, vec3(1., .80, .34), smoothstep(.45, .85, t));
    gl_FragColor = vec4(c * 1.35, t * t * (3. - 2. * t));\n#include <colorspace_fragment>\n}`);
  rocha.position.z = -.30; cauda.position.set(0, -.16, -.028); g.add(rocha, cauda); g.rotation.y = -PI / 4; g.scale.setScalar(1.2);
  return new T.Group().add(g);
}

// Escudo: a pedra protegida por uma bolha de plasma, na cor que depois envolve a cobra
function bolha() {
  const casca = energia(new T.SphereGeometry(.44, 40, 28), 'varying vec3 n, o; void main() { n = normalMatrix * normal; o = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', `varying vec3 n, o; void main() {
    float f = 1. - abs(normalize(n).z), v = graoDe(o * 5.5 + vec3(0., hora * .35, hora * .2)), w = graoDe(o * 5.5 + v * 2.2 - hora * .25);
    float raio = pow(1. - abs(w * 2. - .98), 9.), aro = pow(f, 2.6), brilho = smoothstep(.95, 1., dot(normalize(n), normalize(vec3(-.55, .62, .60))));
    vec3 c = vec3(.06, .30, 1.) * (aro * 1.5 + .13) + vec3(.35, .75, 1.) * (raio * (.30 + .7 * f) + pow(f, 7.) * 1.1) + vec3(.8, .92, 1.) * brilho * .4;
    gl_FragColor = vec4(c, 1.);\n#include <colorspace_fragment>\n}`);
  casca.renderOrder = 1; return new T.Group().add(pedra(.205, 8, { cor: 0x5f6d86, brasa: 0x0d3f9e, rumo: [0, 1, 0] }), casca);
}

// Pontos: cristais de seis lados que saem de uma rocha, todos para o mesmo lado
function druso() {
  const pos = [], cor = [], borda = [], raiz = new T.Color(0x3d0f00), meioTom = new T.Color(0xd06a06), ponta = new T.Color(0xffc248), eixo = new T.Vector3(), para = new T.Quaternion(), cima = new T.Vector3(0, 1, 0), v = new T.Vector3(), c = new T.Color();
  for (let i = 0; i < 13; i++) {
    const grande = i < 4, leque = grande ? (i - 1.4) * .42 + (acaso(i, 1, 6) - .5) * .2 : (acaso(i, 1, 6) - .5) * 2.5, giro = PI + leque, abre = grande ? 1.02 + acaso(i, 2, 6) * .28 : .5 + acaso(i, 2, 6) * .8, alto = grande ? [.62, .88, .74, .52][i] : .20 + acaso(i, 3, 6) * .18, r = grande ? [.100, .124, .108, .084][i] : .034 + acaso(i, 4, 6) * .026, torce = acaso(i, 5, 6) * 6;
    para.setFromUnitVectors(cima, eixo.set(sin(giro) * sin(abre), cos(abre), cos(giro) * sin(abre)));
    const pe = leque * .11 + (acaso(i, 6, 6) - .5) * .10, fundo = grande ? .27 : .10 + acaso(i, 7, 6) * .18;
    const anel = (y, k, desvio = 0) => Array.from({ length: 6 }, (_, a) => new T.Vector3(cos(a * PI / 3 + torce) * r * k, y + (a % 2 ? desvio : 0), sin(a * PI / 3 + torce) * r * k)), baixo = anel(.02, .85), meio = anel(alto - r * 2.3, 1, r * .5), topo = new T.Vector3(r * .2, alto, 0);
    // `emenda` é o vértice oposto à diagonal que divide a face em dois triângulos: ali não há aresta
    const face = (luz, emenda, ...ps) => ps.forEach((q, k) => {
      const y = limita(q.y / alto); v.copy(q).applyQuaternion(para); pos.push(v.x + pe, v.y, v.z + fundo);
      if (y < .6) c.lerpColors(raiz, meioTom, y / .6); else c.lerpColors(meioTom, ponta, (y - .6) / .4);
      c.multiplyScalar(luz); cor.push(c.r, c.g, c.b); borda.push(...[0, 1, 2].map(n => n === k || n === emenda ? 1 : 0));
    });
    for (let a = 0; a < 6; a++) { const b = (a + 1) % 6, lado = .35 + acaso(i, a, 9) * .95, bico = .55 + acaso(i, a, 14) * 1.1; face(lado, 0, baixo[a], meio[a], baixo[b]); face(lado, 2, baixo[b], meio[a], meio[b]); face(bico, -1, meio[a], topo, meio[b]); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cor, 3)); g.setAttribute('borda', new T.Float32BufferAttribute(borda, 3)); g.computeVertexNormals();
  const m = new T.MeshStandardMaterial({ vertexColors: true, metalness: .35, roughness: .08, envMapIntensity: 1.6 });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 borda; varying vec3 bordaV, lugarV;').replace('#include <begin_vertex>', '#include <begin_vertex>\nbordaV = borda; lugarV = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 bordaV, lugarV;${GLSL_RUIDO}`).replace('#include <color_fragment>', '#include <color_fragment>\nfloat nevoa = graoDe(lugarV * 11.); diffuseColor.rgb *= .45 + 1.1 * nevoa;')
      .replace('#include <emissivemap_fragment>', 'vec3 fio = bordaV / max(fwidth(bordaV), 1e-4); float quina = 1. - smoothstep(.4, 1.8, min(fio.x, min(fio.y, fio.z))); totalEmissiveRadiance += vColor.rgb * (.10 + .95 * smoothstep(.45, .75, nevoa)) + vec3(1., .72, .30) * quina * .22 * smoothstep(.02, .4, vColor.r);');
  };
  const base = pedra(.28, 12, { cor: 0x6f6257 }); base.scale.set(1.1, .62, .85); base.position.set(0, -.04, .27);
  const tudo = new T.Group().add(base, new T.Mesh(g, m)); tudo.scale.setScalar(1.1);
  return new T.Group().add(tudo);
}
export const MODELOS = { turbo: cometa(), escudo: bolha(), pontos: druso() };
for (const m of Object.values(MODELOS)) m.traverse(p => { if (p.isMesh && !p.material.isShaderMaterial) p.castShadow = p.receiveShadow = true; });
export const modeloDe = tipo => MODELOS[tipo].clone();

// Clarão redondo que apaga para fora
export function clarao(cor) {
  return new T.Mesh(deitado(new T.PlaneGeometry(2, 2)), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { cor: { value: new T.Color(cor) }, forca: { value: 1 } },
    vertexShader: 'varying vec2 p; void main() { p = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 p; uniform vec3 cor; uniform float forca; void main() { float r = 1. - min(1., length(p)); gl_FragColor = vec4(cor, r * r * forca);\n#include <colorspace_fragment>\n}' }));
}

const vivos = new Map();
export function atualizaEfeitos(dt, jogo, agora) {
  hora.value = agora % 600;
  for (const e of jogo.efeitos) if (!vivos.has(e)) {
    const g = new T.Group(), modelo = modeloDe(e.tipo), luz = clarao(CORES[e.tipo]);
    luz.position.y = -.28; g.add(modelo, luz); cena.add(g); vivos.set(e, { g, modelo, luz, cresce: 0, fase: Math.random() * 6 });
  }
  for (const [e, v] of vivos) {
    if (!jogo.efeitos.includes(e)) { cena.remove(v.g); vivos.delete(e); continue; }
    v.cresce = Math.min(1, v.cresce + dt * 2.6); const t = v.cresce - 1, salto = 1 + 2.7 * t ** 3 + 1.7 * t ** 2, a = semMovimento ? 0 : agora + v.fase;
    // No último segundo e meio ele encolhe, avisando que vai sumir
    v.g.scale.setScalar(Math.max(.01, salto) * (.35 + .65 * limita(e.resta / 1500)) * 1.16);
    v.g.position.set(e.x + .5 - MEIO, .34, e.y + .5 - MEIO);
    v.modelo.rotation.set(sin(a * 1.7) * .16, e.tipo === 'escudo' ? a * .35 : sin(a * 1.1) * .10, cos(a * 1.7) * .16);
    v.luz.material.uniforms.forca.value = .30 + sin(a * 3) * .06; v.luz.scale.setScalar(1.02);
  }
}
export function limpaEfeitos() { for (const v of vivos.values()) cena.remove(v.g); vivos.clear(); }

// Imagem de cada bônus para o placar. O desenho sai sobre preto e sobre branco, e a diferença dá a transparência; o que só soma luz vale pelo próprio brilho
export function retratos(tipos, lado = 112) {
  const s = new T.Scene(), c = new T.OrthographicCamera(-.60, .60, .60, -.60, .1, 10), luz = sol.clone(), saida = {}; luz.castShadow = false; s.add(luz); s.environment = cena.environment; s.environmentIntensity = cena.environmentIntensity;
  c.position.y = 5; c.rotation.x = -PI / 2; gl.setPixelRatio(1); gl.setSize(lado, lado, false);
  const papel = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); papel.canvas.width = papel.canvas.height = lado;
  for (const tipo of tipos) {
    const m = modeloDe(tipo); m.rotation.x = .12; s.add(m);
    const [preto, branco] = [0x000000, 0xffffff].map(f => { gl.setClearColor(f); gl.render(s, c); papel.drawImage(gl.domElement, 0, 0); return papel.getImageData(0, 0, lado, lado); });
    for (let i = 0; i < preto.data.length; i += 4) { const a = Math.max(255 - limita(branco.data[i + 1] - preto.data[i + 1], 0, 255), preto.data[i], preto.data[i + 1], preto.data[i + 2]); for (let k = 0; k < 3; k++) preto.data[i + k] = a ? Math.min(255, preto.data[i + k] * 255 / a) : 0; preto.data[i + 3] = a; }
    papel.putImageData(preto, 0, 0); saida[tipo] = papel.canvas.toDataURL(); s.remove(m);
  }
  gl.setClearColor(0x08080a); return saida;
}
