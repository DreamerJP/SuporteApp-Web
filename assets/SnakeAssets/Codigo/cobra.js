import * as T from 'three';
import { MEIO, cena } from './cena.js';
import { limita } from './contas.js';
import { pinta } from './oficina.js';

// O corpo é uma peça repetida, e o sombreador curva cada uma ao longo do caminho guardado nesta textura:
// posição e direção a cada 1/POR_CASA de casa. Cada trecho entre duas bordas do tabuleiro começa e termina atrás dos asteroides, onde a cobra afunda e escurece até sumir.
const LARGURA = 512, LINHAS = 16, POR_CASA = 10, SOBRA = .95, PECAS = 700, BOJOS = 4;

const GLSL_COMUM = `
  float mergulho(vec2 p) { float d = max(abs(p.x), abs(p.y)) - ${MEIO.toFixed(1)}; return smoothstep(.02, .60, d) * .98; }`;
const GLSL_CORPO = `
  uniform highp sampler2D caminho; uniform float total, ponta, bojos[${BOJOS}]; attribute vec4 trecho;
  vec4 noCaminho(float s) { float f = trecho.y + s * ${POR_CASA}.; float i = floor(f); int a = int(i); ivec2 t = ivec2(a % ${LARGURA}, a / ${LARGURA}), u = ivec2((a + 1) % ${LARGURA}, (a + 1) / ${LARGURA}); return mix(texelFetch(caminho, t, 0), texelFetch(caminho, u, 0), f - i); }
  vec3 curva(vec3 p, out vec2 frente, out float s) {
    s = min(clamp(trecho.x + p.z, trecho.z, trecho.w), total);
    vec4 c = noCaminho(s); frente = normalize(c.zw);
    float resta = max(0., total - s) / ponta, fino = resta < 1. ? pow(resta, .6) : 1., cheio = 0.;
    for (int i = 0; i < ${BOJOS}; i++) { float d = (s - bojos[i]) / .42; cheio += exp(-d * d); }
    fino *= 1. + .15 * cheio;
    vec3 r = vec3(c.x - frente.y * p.x * fino, p.y * fino, c.y + frente.x * p.x * fino);
    r.y -= mergulho(r.xz); return r;
  }`;

const peles = new Map();
const textura = ({ L, A }, dados, srgb, repete) => { const t = new T.DataTexture(dados, L, A); t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.wrapT = repete ? T.RepeatWrapping : T.ClampToEdgeWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
const mapas = (m, repete) => ({ cor: textura(m, m.cor, true, repete), forma: textura(m, m.forma, false, repete), extra: textura(m, m.extra, false, repete) });
export async function preparaSkin(i) {
  if (peles.has(i)) return;
  const m = await pinta('skin', i), geometria = ({ pos, uv, ind }, Tipo) => { const g = new Tipo(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new T.Float32BufferAttribute(new Float32Array(pos.length).map((_, k) => k % 3 === 1 ? 1 : 0), 3)); g.setIndex(ind); return g; };
  peles.set(i, { passo: m.passo, brilho: m.brilho, tom: m.tom, corpo: geometria(m.corpo, T.InstancedBufferGeometry), cabeca: geometria(m.cabeca, T.BufferGeometry), mapasCorpo: mapas(m.corpo.mapas, true), mapasCabeca: mapas(m.cabeca.mapas, false) });
}

export class Cobra {
  constructor() {
    this.dados = new Float32Array(LARGURA * LINHAS * 4);
    this.caminho = new T.DataTexture(this.dados, LARGURA, LINHAS, T.RGBAFormat, T.FloatType);
    this.comuns = { caminho: { value: this.caminho }, total: { value: 1 }, ponta: { value: 1 }, bojos: { value: new Array(BOJOS).fill(-99) }, escudo: { value: 0 }, turbo: { value: 0 }, luz: { value: 1 }, brilho: { value: 1 }, tom: { value: 1 } };
    this.trechos = new T.InstancedBufferAttribute(new Float32Array(PECAS * 4), 4).setUsage(T.DynamicDrawUsage);
    this.matCorpo = this.material(true); this.matCabeca = this.material(false);
    this.corpo = new T.Mesh(new T.InstancedBufferGeometry(), this.matCorpo); this.cabecas = [0, 1].map(() => new T.Mesh(new T.BufferGeometry(), this.matCabeca));
    this.corpo.customDepthMaterial = this.sombra(true);
    const sombraCabeca = this.sombra(false);
    this.grupo = new T.Group().add(this.corpo, ...this.cabecas);
    for (const m of this.grupo.children) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; if (m !== this.corpo) m.customDepthMaterial = sombraCabeca; }
    cena.add(this.grupo);
    this.skin = -1;
  }

  material(corpo) {
    const m = new T.MeshStandardMaterial({ side: T.DoubleSide });
    m.userData.mapas = { pele: { value: null }, forma: { value: null }, extra: { value: null } };
    m.onBeforeCompile = p => {
      Object.assign(p.uniforms, this.comuns, m.userData.mapas);
      p.vertexShader = p.vertexShader.replace('#include <common>', `#include <common>\n${GLSL_COMUM}${corpo ? GLSL_CORPO : ''}\nvarying vec2 frenteV, uvV; varying float foraV;`)
        .replace('#include <begin_vertex>', corpo ? 'float ao_longo; vec3 transformed = curva(position, frenteV, ao_longo); uvV = uv; foraV = max(abs(transformed.x), abs(transformed.z)) - ' + MEIO + '.;'
          : 'vec3 transformed = position; frenteV = -normalize(modelMatrix[2].xz); uvV = uv; vec2 lugar = (modelMatrix * vec4(position, 1.)).xz; transformed.y -= mergulho(lugar); foraV = max(abs(lugar.x), abs(lugar.y)) - ' + MEIO + '.;');
      p.fragmentShader = p.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 frenteV, uvV; varying float foraV; uniform sampler2D pele, forma, extra; uniform float escudo, turbo, luz, brilho, tom; vec4 outros; vec3 cheia;')
        .replace('#include <map_fragment>', 'if (foraV > .62) discard; float some = 1. - smoothstep(.12, .52, foraV); outros = texture2D(extra, uvV); cheia = texture2D(pele, uvV).rgb; float lado = abs(uvV.x * 2. - 1.); diffuseColor.rgb = cheia * luz * mix(1., tom, outros.b) * mix(1., .55, smoothstep(.45, .95, lado)) * some;')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = max(.06, outros.g);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = outros.b;')
        .replace('#include <normal_fragment_begin>', 'vec3 n0 = texture2D(forma, uvV).xyz * 2. - 1.; vec2 f0 = normalize(frenteV); vec3 normal = normalize((viewMatrix * vec4(-f0.y * n0.x - f0.x * n0.z, n0.y, f0.x * n0.x - f0.y * n0.z, 0.)).xyz); vec3 nonPerturbedNormal = normal;')
        .replace('#include <normal_fragment_maps>', '')
        .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance = cheia * outros.r * brilho * luz;
          float contra = smoothstep(.42, .72, lado);
          totalEmissiveRadiance += vec3(.16, .52, 1.) * escudo * (contra * .95 + .05) + vec3(1., .40, .10) * turbo * contra * .8; totalEmissiveRadiance *= some;`);
    };
    m.customProgramCacheKey = () => corpo ? 'corpo' : 'cabeca';
    return m;
  }
  sombra(corpo) {
    const m = new T.MeshDepthMaterial({ side: T.DoubleSide });
    m.onBeforeCompile = p => { Object.assign(p.uniforms, this.comuns); p.vertexShader = p.vertexShader.replace('#include <common>', `#include <common>\n${GLSL_COMUM}${corpo ? GLSL_CORPO : ''}`).replace('#include <begin_vertex>', corpo ? 'vec2 f_; float s_; vec3 transformed = curva(position, f_, s_);' : 'vec3 transformed = position; transformed.y -= mergulho((modelMatrix * vec4(position, 1.)).xz);'); };
    m.customProgramCacheKey = () => corpo ? 'sombraCorpo' : 'sombraCabeca';
    return m;
  }

  veste(i) {
    if (this.skin === i) return;
    const p = peles.get(i); this.skin = i; this.passo = p.passo;
    this.comuns.brilho.value = p.brilho; this.comuns.tom.value = p.tom;
    const g = new T.InstancedBufferGeometry(); g.index = p.corpo.index; g.attributes = { ...p.corpo.attributes, trecho: this.trechos }; g.instanceCount = 0;
    this.corpo.geometry = g;
    for (const c of this.cabecas) c.geometry = p.cabeca;
    for (const [mat, mapas] of [[this.matCorpo, p.mapasCorpo], [this.matCabeca, p.mapasCabeca]]) { const u = mat.userData.mapas; u.pele.value = mapas.cor; u.forma.value = mapas.forma; u.extra.value = mapas.extra; }
  }

  comeca() { this.texel = 0; this.pecas = 0; this.s = 0; this.abre = null; }
  poe(x, z, fx, fz) { this.dados.set([x, z, fx, fz], this.texel++ * 4); }
  // Abre um trecho em `s`, vindo de fora do tabuleiro (entra) ou da cabeça; `x`,`z` é o ponto e `f` a direção da frente
  abreTrecho(x, z, f, entra) {
    const antes = entra ? Math.ceil(SOBRA * POR_CASA) : 2;
    this.abre = { s: this.s, texel: this.texel + antes, folga: antes / POR_CASA };
    for (let i = antes; i > 0; i--) this.poe(x + f.x * i / POR_CASA, z + f.y * i / POR_CASA, f.x, f.y);
    this.ultimo = { x, z, fx: f.x, fz: f.y };
  }
  // Recebe os pontos em passos de comprimento livre e guarda em espaçamento fixo
  segue(x, z, fx, fz, ds) {
    const u = this.ultimo, base = this.abre, fim = this.s + ds;
    for (let n = this.texel - base.texel; base.s + n / POR_CASA <= fim + 1e-6; n++) { const t = ds ? limita((base.s + n / POR_CASA - this.s) / ds) : 0; this.poe(u.x + (x - u.x) * t, u.z + (z - u.z) * t, u.fx + (fx - u.fx) * t, u.fz + (fz - u.fz) * t); }
    this.s = fim; this.ultimo = { x, z, fx, fz };
  }
  fechaTrecho() {
    const { s, texel, folga } = this.abre, u = this.ultimo, extra = SOBRA;
    const n0 = this.texel - texel;
    for (let n = n0; n <= n0 + SOBRA * POR_CASA + 2; n++) { const d = s + n / POR_CASA - this.s; this.poe(u.x - u.fx * d, u.z - u.fz * d, u.fx, u.fz); }
    const de = s - folga, ate = this.s + extra, p = this.passo;
    for (let i = Math.floor(de / p); i * p < ate && this.pecas < PECAS; i++) this.trechos.setXYZW(this.pecas++, i * p, texel - s * POR_CASA, de, ate);
  }
  // O último trecho pode passar do rabo: o sombreador corta em `total`
  termina(total) {
    const c = this.comuns; c.total.value = total; c.ponta.value = Math.min(2.2, total * .75);
    this.corpo.geometry.instanceCount = this.pecas; this.trechos.needsUpdate = true; this.caminho.needsUpdate = true;
  }
  poeCabeca(i, x, z, fx, fz, visivel = true) { const m = this.cabecas[i]; m.visible = visivel; m.position.set(x, 0, z); m.rotation.y = Math.atan2(-fx, -fz); }
  // Corpo livre, fora do tabuleiro: `pontos` da cabeça ao rabo
  desenhaLivre(pontos) {
    this.comeca();
    const f = (a, b) => { const d = Math.hypot(a.x - b.x, a.z - b.z) || 1; return { x: (a.x - b.x) / d, y: (a.z - b.z) / d }; }, frente = f(pontos[0], pontos[1]);
    this.abreTrecho(pontos[0].x, pontos[0].z, frente, false);
    for (let i = 1; i < pontos.length; i++) { const a = pontos[i - 1], b = pontos[i], g = f(a, pontos[Math.min(pontos.length - 1, i + 1)]); this.segue(b.x, b.z, g.x, g.y, Math.hypot(b.x - a.x, b.z - a.z)); }
    const total = this.s; this.fechaTrecho(); this.termina(total);
    this.poeCabeca(0, pontos[0].x, pontos[0].z, frente.x, frente.y); this.cabecas[1].visible = false;
  }
}
