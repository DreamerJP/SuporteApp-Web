import * as T from 'three';
import { acaso, fractal, limita, suaviza } from './contas.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { cena, semMovimento } from './cena.js';
import { clarao, modeloDe } from './efeitos.js';
import { levanta } from './poeira.js';
import { GLSL_RELEVO, GLSL_RUIDO } from './rocha.js';

// O presente é um meteoro partido em cacos encaixados: fechado, só as rachaduras aparecem; ao abrir, cada caco voa para o seu lado
const { sin, cos, PI, exp } = Math, CACOS = 15, RAIO = 1.5, FUNDO = .55, CHEGADA = 1.25, FOGO = [0xffd070, 0xff8a24, 0xff5212, 0x7a3a22];
const grupo = new T.Group(), lava = { racha: { value: .03 }, calor: { value: 1 } }, luz = clarao(0xff7a24), estouro = clarao(0xffe6b8), nucleo = new T.Mesh(new T.SphereGeometry(.62, 32, 20), new T.MeshBasicMaterial({ color: 0xffa040 }));
const premio = modeloDe('pontos'), cauda = Array.from({ length: 16 }, (_, i) => clarao(i < 4 ? 0xffc060 : 0xff5a18));
let cacos = null, fase = '', t = 0, sobra = 0;
grupo.visible = estouro.visible = luz.visible = premio.visible = false; estouro.position.y = 6; luz.position.y = -2; cena.add(grupo, estouro, luz, premio, ...cauda);

function monta() {
  const sementes = Array.from({ length: CACOS }, (_, i) => { const y = 1 - 2 * (i + .5) / CACOS, a = i * 2.4 + acaso(i, 1, 4) * .9, r = Math.sqrt(1 - y * y); return new T.Vector3(r * cos(a), y + (acaso(i, 2, 4) - .5) * .3, r * sin(a)).normalize(); });
  const bruta = new T.IcosahedronGeometry(1, 30); bruta.deleteAttribute('uv'); bruta.deleteAttribute('normal');
  const g = mergeVertices(bruta, 1e-4), p = g.attributes.position, n = p.count, borda = new Float32Array(n), cor = new Float32Array(n * 3), v = new T.Vector3(), w = new T.Vector3();
  const perto = q => { w.set(q.x + (fractal(q.x * 3 + 4, q.y * 3, q.z * 3, 3) - .5) * .5, q.y + (fractal(q.x * 3, q.y * 3 + 9, q.z * 3, 3) - .5) * .5, q.z + (fractal(q.x * 3, q.y * 3, q.z * 3 + 6, 3) - .5) * .5); let a = 9, b = 9, i = 0; sementes.forEach((s, k) => { const d = s.distanceTo(w); if (d < a) { b = a; a = d; i = k; } else if (d < b) b = d; }); return [i, b - a]; };
  const bocas = Array.from({ length: 11 }, (_, i) => [new T.Vector3(acaso(i, 7, 2) - .5, acaso(i, 8, 2) - .5, acaso(i, 9, 2) - .5).normalize(), .12 + acaso(i, 5, 7) ** 2 * .26]), crateras = q => bocas.reduce((s, [b, r]) => { const d = q.distanceTo(b) / r; return s + (d < 1.4 ? r * (d < 1 ? (1 - d * d) * .42 - .08 : -.08 * (1 - suaviza(1, 1.4, d))) : 0); }, 0);
  const dono = [];
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(p, i); const [k, e] = perto(v), fino = fractal(v.x * 7, v.y * 7, v.z * 7, 4), h = (fractal(v.x * 1.2 + 2, v.y * 1.2, v.z * 1.2, 2) - .5) * .60 - Math.abs(fractal(v.x * 2.6, v.y * 2.6 + 5, v.z * 2.6, 3) - .5) * .42 + .06 + (fino - .5) * .10 - crateras(v) - (1 - suaviza(0, .13, e)) * .09, c = limita(.060 + h * .10 + (fino - .5) * .10, .016);
    dono[i] = k; borda[i] = e; cor.set([c * 1.05, c * .92, c * .82], i * 3); p.setXYZ(i, v.x * (1 + h), v.y * (1 + h), v.z * (1 + h));
  }
  g.computeVertexNormals();
  const N = g.attributes.normal, idx = g.index.array, doCaco = [], porLado = new Map(), saida = Array.from({ length: CACOS }, () => ({ pos: [], nor: [], cor: [], borda: [] }));
  for (let f = 0; f < idx.length; f += 3) { const a = dono[idx[f]], b = dono[idx[f + 1]], c = dono[idx[f + 2]], k = b === c ? b : a; doCaco.push(k); for (let e = 0; e < 3; e++) { const i = idx[f + e], j = idx[f + (e + 1) % 3], s = saida[k]; s.pos.push(p.getX(i), p.getY(i), p.getZ(i)); s.nor.push(N.getX(i), N.getY(i), N.getZ(i)); s.cor.push(...cor.subarray(i * 3, i * 3 + 3)); s.borda.push(borda[i]); porLado.set(i * n + j, k); } for (const e of [0, 2, 1]) { const i = idx[f + e], s = saida[k]; s.pos.push(p.getX(i) * FUNDO, p.getY(i) * FUNDO, p.getZ(i) * FUNDO); s.nor.push(-N.getX(i), -N.getY(i), -N.getZ(i)); s.cor.push(.03, .022, .02); s.borda.push(.05); } }
  // Cada caco é uma casca grossa: paredes onde dois se encostam, da face de fora até a de dentro
  for (const [lado, k] of porLado) { const i = Math.floor(lado / n), j = lado % n; if (porLado.get(j * n + i) === k) continue; const A = v.fromBufferAttribute(p, i).clone(), B = w.fromBufferAttribute(p, j).clone(), a = A.clone().multiplyScalar(FUNDO), b = B.clone().multiplyScalar(FUNDO), m = B.clone().sub(A).cross(A).normalize().negate(), s = saida[k]; for (const [q, e] of [[A, .15], [a, .03], [B, .15], [B, .15], [a, .03], [b, .03]]) { s.pos.push(q.x, q.y, q.z); s.nor.push(m.x, m.y, m.z); s.cor.push(.045, .034, .030); s.borda.push(e); } }
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: .92, envMapIntensity: .25, side: T.DoubleSide });
  material.onBeforeCompile = s => { Object.assign(s.uniforms, lava); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float borda; varying float bordaV; varying vec3 lugarV;').replace('#include <begin_vertex>', '#include <begin_vertex>\nbordaV = borda; lugarV = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float bordaV; varying vec3 lugarV; uniform float racha, calor;' + GLSL_RUIDO).replace('#include <color_fragment>', '#include <color_fragment>\nfloat grao = graoDe(lugarV * 7.); diffuseColor.rgb *= .45 + 1.1 * grao;').replace('#include <normal_fragment_maps>', GLSL_RELEVO.replace('RELEVO', '.17')).replace('#include <emissivemap_fragment>', 'float beira = bordaV + (grao - .5) * .055 * smoothstep(0., .03, bordaV), quente = 1. - smoothstep(0., racha, beira), brasa = 1. - smoothstep(0., racha * 3.2, beira); totalEmissiveRadiance += (mix(vec3(1., .16, .02), vec3(1., .72, .28), quente * quente) * quente * 1.7 + vec3(.9, .13, .01) * brasa * brasa * .22) * calor;'); };
  cacos = saida.map((s, i) => { const c = new T.BufferGeometry(); for (const [nome, d, k] of [['position', s.pos, 3], ['normal', s.nor, 3], ['color', s.cor, 3], ['borda', s.borda, 1]]) c.setAttribute(nome, new T.Float32BufferAttribute(d, k)); const m = new T.Mesh(c, material); m.castShadow = m.receiveShadow = true; m.userData = { rumo: sementes[i], eixo: new T.Vector3(acaso(i, 3, 3) - .5, acaso(i, 4, 3) - .5, acaso(i, 5, 3) - .5).normalize(), forca: .8 + acaso(i, 6, 3) * .6 }; grupo.add(m); return m; });
  grupo.add(nucleo);
}

const muda = nova => { fase = nova; t = 0; };
export const presenteChega = () => { if (!cacos) monta(); muda(semMovimento ? 'espera' : 'chega'); };
export const presenteEspera = () => muda('espera');
export const presenteForca = () => muda('forca');
export const presenteAbre = () => { muda('aberto'); levanta(0, 0, FOGO, 130, { forca: 8, tamanho: .13 }); levanta(0, 0, [0xfff2cc, 0xffc848], 70, { forca: 4.5, tamanho: .09 }); };

// Desenha o presente e devolve há quantos segundos ele abriu, ou -1. `longe` é a distância da borda da tela em casas
export function mostraPresente(sim, dt, agora, longe, temSkin) {
  const aberto = sim && fase === 'aberto'; grupo.visible = sim && !!cacos && !(aberto && t > 1.7); luz.visible = sim; estouro.visible = aberto && t < 1; premio.visible = aberto && !temSkin;
  if (!sim || !cacos) { for (const c of cauda) c.visible = false; return -1; }
  t += dt;
  const pulso = .5 + .5 * sin(agora * 2.4), abre = aberto ? 1 - exp(-t * 2.6) : 0, forca = fase === 'forca' ? limita(t / .9) : 0;
  let x = 0, z = 0;
  if (fase === 'chega') {
    const k = limita(t / CHEGADA), resta = (1 - k) ** 2; x = longe.x * resta; z = -longe.z * resta;
    for (sobra += dt * 170 * (1 - k); sobra > 1; sobra--) levanta(x + (Math.random() - .2) * RAIO * 1.4, z - (Math.random() - .2) * RAIO * 1.4, FOGO, 1, { forca: 2.4, tamanho: .11, rumo: { x: .8, y: -.65 } });
    if (k >= 1) { muda('espera'); levanta(0, 0, FOGO, 34, { forca: 3.5, tamanho: .10 }); }
  } else if (fase === 'espera' && t < 1.4 && !semMovimento) { const k = exp(-t * 4) * sin(t * 13) * .22; x = -k; z = k * .8; }
  cauda.forEach((c, i) => { const q = fase === 'chega' ? t : fase === 'espera' && t < .5 ? CHEGADA + t : -1, f = 1 - i / cauda.length; c.visible = q >= 0; if (q < 0) return; const r = (1 - limita((q - (i + 1) * .028) / CHEGADA)) ** 2, rumo = limita((r - (1 - limita(q / CHEGADA)) ** 2) * 14); c.position.set(longe.x * r, 1 + i * .01, -longe.z * r); c.scale.setScalar(RAIO * (.7 + 1.5 * f)); c.material.uniforms.forca.value = (.25 + .55 * f) * rumo * (.85 + Math.random() * .3); });
  if (forca) { x += sin(agora * 71) * .05 * forca; z += cos(agora * 83) * .05 * forca; }
  grupo.position.set(x, 3, z); grupo.scale.setScalar(RAIO * (1 + forca * .05)); if (!semMovimento) { grupo.rotation.set(.35, agora * .22, .25); }
  lava.racha.value = .020 + pulso * .008 + forca * .055 + (aberto ? .075 * exp(-t * 1.8) : 0); lava.calor.value = aberto ? 1.9 * exp(-t * 1.5) + .1 : .85 + pulso * .35 + forca * .9;
  nucleo.scale.setScalar(Math.max(.01, 1 - abre * 1.6)); nucleo.visible = !aberto || t < .12;
  for (const c of cacos) { const { rumo, eixo, forca: f } = c.userData; c.position.copy(rumo).multiplyScalar(abre * 4.6 * f); c.quaternion.setFromAxisAngle(eixo, abre * 5 * f); c.scale.setScalar(Math.max(.001, 1 - suaviza(.35, 1.6, aberto ? t : 0))); }
  luz.position.set(x, -2, z); luz.scale.setScalar(aberto ? 5.2 : 3.4 + forca); luz.material.uniforms.forca.value = aberto ? .34 : .30 + pulso * .10 + forca * .45; luz.material.uniforms.cor.value.set(aberto ? 0xffb040 : 0xff6a1c);
  estouro.scale.setScalar(2 + 7 * (1 - exp(-t * 7))); estouro.material.uniforms.forca.value = aberto ? 1.5 * exp(-t * 4.5) : 0;
  if (premio.visible) { premio.position.set(0, 1, 0); premio.scale.setScalar(2.6 * (1 - exp(-t * 4))); premio.rotation.set(sin(agora * 1.5) * .25, sin(agora * .8) * .4, cos(agora * 1.5) * .25); }
  return aberto ? t : -1;
}
