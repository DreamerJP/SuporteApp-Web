import * as T from 'three';
import { CASAS, cena, relogio } from './cena.js';
import { ACASO, densidade, grao } from './espaco.js';

// Por casa: por onde a cobra entrou, por onde saiu e quando deixou a casa. O sombreador espalha a poeira a partir disso.
const marcas = new Float32Array(CASAS * CASAS * 4), mapa = new T.DataTexture(marcas, CASAS, CASAS, T.RGBAFormat, T.FloatType);
const codigo = d => (d.x + 1) * 3 + d.y + 1;
export function apagaMarcas() { marcas.fill(0); mapa.needsUpdate = true; }
export function marcaCasa(x, y, entrada, saida, quando) { marcas.set([codigo(entrada), codigo(saida), quando, 1], (y * CASAS + x) * 4); mapa.needsUpdate = true; }

const material = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { marcas: { value: mapa }, tempo: relogio, densidade, lado: grao },
  vertexShader: 'varying vec2 p; void main() { p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec2 p; uniform highp sampler2D marcas; uniform float tempo, densidade, lado; ${ACASO}
    vec2 rumo(float c) { return vec2(floor(c / 3. + .01) - 1., mod(c + .01, 3.) - 1.); }
    void main() {
      vec2 g = p + ${CASAS / 2}.; ivec2 c = clamp(ivec2(floor(g)), ivec2(0), ivec2(${CASAS - 1})); vec4 m = texelFetch(marcas, c, 0);
      float idade = tempo - m.z; if (m.w < .5 || idade < 0. || idade > 2.4) discard;
      vec2 q = g - vec2(c) - .5, e = rumo(m.x), s = rumo(m.y);
      float d = dot(e, s) > .5 ? abs(dot(q, vec2(-s.y, s.x))) : abs(length(q - .5 * s + .5 * e) - .5);
      float vida = exp(-idade / .8) * (1. - idade / 2.4), pixel = fwidth(p.x) * densidade, perto = 1. - smoothstep(0., .40, d);
      vec2 k = floor(g / lado), o = g - (k + .25 + .5 * vec2(acaso(k), acaso(k + 57.))) * lado;
      float h = acaso(k + 23.), r = (.55 + .5 * acaso(k + 91.)) * pixel;
      float grao = step(1. - .5 * perto, h) * exp(-dot(o, o) / (r * r)) * smoothstep(0., .25, vida - acaso(k + 7.) * .55);
      gl_FragColor = vec4(mix(vec3(.55, .70, 1.), vec3(1., .85, .62), acaso(k + 41.)) * grao * .30 + vec3(.007, .010, .016) * perto * perto * vida, 1.);
      #include <colorspace_fragment>
    }` });
const malha = new T.Mesh(new T.PlaneGeometry(CASAS, CASAS).rotateX(-Math.PI / 2), material); malha.position.y = -.2; malha.renderOrder = -1; cena.add(malha);
