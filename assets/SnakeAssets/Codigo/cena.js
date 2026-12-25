import * as T from 'three';

export const CASAS = 20, MEIO = CASAS / 2;
export const tela = document.getElementById('cena'), cena = new T.Scene();
export const camera = new T.PerspectiveCamera(18, 1, 5, 400);
export const toque = matchMedia('(pointer: coarse)').matches, semMovimento = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const relogio = { value: 0 };

export const gl = new T.WebGLRenderer({ canvas: tela, antialias: true, powerPreference: 'high-performance' });
gl.toneMapping = T.NeutralToneMapping;
gl.shadowMap.enabled = true;
gl.shadowMap.type = T.PCFShadowMap;
gl.setClearColor(0x08080a);

const AZIMUTE = -2.25, ALTURA = 40 * Math.PI / 180;
export const sol = new T.DirectionalLight(0xfff1dc, 3.5);
sol.position.set(Math.cos(AZIMUTE) * Math.cos(ALTURA), Math.sin(ALTURA), Math.sin(AZIMUTE) * Math.cos(ALTURA)).multiplyScalar(30);
sol.castShadow = true;
sol.shadow.mapSize.setScalar(toque ? 1536 : 2048);
Object.assign(sol.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 10, far: 50 });
sol.shadow.bias = -.0006;
sol.shadow.normalBias = .02;
sol.shadow.radius = 2.2;
cena.add(sol);

// Contraluz fria do lado oposto ao sol: sem ela o lado escuro some no fundo
const contraluz = new T.DirectionalLight(0x86acff, 1.1);
contraluz.position.set(.62, .34, .70);
cena.add(contraluz);

// Reflexos: céu escuro, clarão largo do lado do sol e azul do outro
{
  const ceu = new T.Scene(), bola = new T.Mesh(new T.SphereGeometry(10, 48, 32), new T.ShaderMaterial({
    side: T.BackSide, uniforms: { s: { value: sol.position.clone().normalize() } },
    vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 s; void main() { vec3 n = normalize(d);
      vec3 c = mix(vec3(.10, .12, .18), vec3(.30, .33, .42), smoothstep(-.4, .6, n.y));
      c += vec3(1., .93, .82) * (smoothstep(.72, .97, dot(n, s)) * 3.2 + smoothstep(.1, 1., dot(n, s)) * .35);
      c += vec3(.30, .48, .85) * smoothstep(.70, .95, dot(n, normalize(vec3(.75, .5, .45)))) * 1.1;
      gl_FragColor = vec4(c, 1.); }`,
  }));
  ceu.add(bola);
  const gerador = new T.PMREMGenerator(gl);
  cena.environment = gerador.fromScene(ceu, .02).texture;
  cena.environmentIntensity = .72;
  gerador.dispose();
}

// Enquadramento: `casa` é o tamanho de uma casa em pixels; `x` e `y`, onde o centro do tabuleiro fica na tela
export const medida = { largura: 0, altura: 0 }, quadro = { casa: 40, x: 0, y: 0 };
const NITIDEZ = [1, .8, .64, .5], LENTO = 1 / 48, AMOSTRA = 70;
let nivel = 0, ritmos = [], anterior = 0, vigia = true;
function mudaNivel(n) { nivel = n; sol.shadow.mapSize.setScalar(n > 1 ? 1024 : toque ? 1536 : 2048); sol.shadow.map?.dispose(); sol.shadow.map = null; }
// Aparelho que não chega a 48 quadros por segundo perde nitidez em degraus. Se o degrau não acelerar, o limite é outro (economia de energia, por exemplo) e ele é desfeito.
export function vigiaRitmo(dt) {
  if (!vigia || dt >= .2) return;
  if (ritmos.push(dt) < AMOSTRA) return;
  const meio = ritmos.sort((a, b) => a - b)[AMOSTRA >> 1]; ritmos = [];
  if (anterior && meio > anterior * .93) { mudaNivel(nivel - 1); vigia = false; return; }
  anterior = 0;
  if (meio > LENTO && nivel < NITIDEZ.length - 1) { anterior = meio; mudaNivel(nivel + 1); }
}
export function redimensiona(refaz) {
  const largura = document.documentElement.clientWidth, altura = document.documentElement.clientHeight, densidade = Math.min(devicePixelRatio || 1, 2) * NITIDEZ[nivel];
  if (!refaz && largura === medida.largura && altura === medida.altura && densidade === medida.densidade) return false;
  Object.assign(medida, { largura, altura, densidade, emPe: altura > largura * 1.05 });
  gl.setPixelRatio(densidade);
  gl.setSize(largura, altura, false);
  camera.aspect = largura / altura;
  return true;
}
export function enquadra({ casa, x, y }) {
  Object.assign(quadro, { casa, x, y });
  const { largura, altura } = medida;
  camera.position.set(0, altura / casa / 2 / Math.tan(camera.fov * Math.PI / 360), 0);
  camera.rotation.set(-Math.PI / 2, 0, 0);
  camera.setViewOffset(largura, altura, largura / 2 - x, altura / 2 - y, largura, altura);
}
export const naTela = (x, z) => ({ x: quadro.x + x * quadro.casa, y: quadro.y + z * quadro.casa });
