import * as T from 'three';
import { MEIO, camera, cena, gl, medida, relogio } from './cena.js';

export const ACASO = 'float acaso(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }';
const FUNDO = 60, LADO = 110;

// A nebulosa é cara de calcular: sai uma vez para uma textura. O alfa guarda a densidade de estrelas.
const nebulosa = new T.WebGLRenderTarget(1024, 1024, { type: T.HalfFloatType, depthBuffer: false, wrapS: T.MirroredRepeatWrapping, wrapT: T.MirroredRepeatWrapping });
export function pintaNebulosa() {
  const quadro = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthTest: false,
    vertexShader: 'varying vec2 p; void main() { p = position.xy; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 p; ${ACASO}
      float ruido(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(acaso(i), acaso(i + vec2(1., 0.)), f.x), mix(acaso(i + vec2(0., 1.)), acaso(i + 1.), f.x), f.y); }
      float fractal(vec2 q) { float s = 0., a = .5; for (int i = 0; i < 7; i++) { s += ruido(q) * a; q = mat2(1.62, 1.18, -1.18, 1.62) * q + 7.3; a *= .5; } return s; }
      void main() {
        vec2 q = p * 3.2 + 40., d = vec2(fractal(q), fractal(q + 19.)) - .5;
        float b = dot(p, normalize(vec2(.62, .78))) + .06 + d.x * .42, faixa = exp(-b * b / .075), miolo = exp(-b * b / .014);
        float nuvem = fractal(q * 1.5 + d * 2.6), sombra = smoothstep(.42, .66, fractal(q * 1.25 + d * 3.4 + 60.)) * exp(-pow(b + .03, 2.) / .03);
        float fibra = 1. - abs(fractal(q * 3.1 + d * 4.) * 2. - 1.); float luz = (faixa * .40 + miolo * .80) * smoothstep(.30, .80, nuvem) * (.25 + 1.05 * fibra * fibra) * (1. - sombra * .88);
        vec3 cor = mix(vec3(.040, .052, .080), vec3(.150, .126, .108), clamp(miolo * 1.1 + (nuvem - .5) * .8, 0., 1.)) * luz;
        cor += vec3(.0030, .0036, .0060) + vec3(.005, .008, .014) * smoothstep(.40, .75, fractal(q * .7 + 90.));
        gl_FragColor = vec4(cor, faixa * (1. - sombra * .8));
      }` }));
  gl.setRenderTarget(nebulosa); gl.render(quadro, new T.Camera()); gl.setRenderTarget(null);
  quadro.geometry.dispose(); quadro.material.dispose();
}

export const claridade = { value: 1 }, veu = { value: 0 }, densidade = { value: 1 }, malha = { value: 1 }, grao = { value: .11 };
const material = new T.ShaderMaterial({ depthWrite: false,
  uniforms: { nebulosa: { value: nebulosa.texture }, tempo: relogio, claridade, veu, densidade, malha },
  vertexShader: `varying vec2 ceu, plano; void main() { vec4 m = modelMatrix * vec4(position, 1.); ceu = m.xz; plano = cameraPosition.xz + (m.xz - cameraPosition.xz) * cameraPosition.y / (cameraPosition.y - m.y); gl_Position = projectionMatrix * viewMatrix * m; }`,
  fragmentShader: `varying vec2 ceu, plano; uniform sampler2D nebulosa; uniform float tempo, claridade, veu, densidade, malha; ${ACASO}
    vec3 estrelas(vec2 p, float lado, float chance, float raio, float pixel) {
      lado *= malha; vec2 c = floor(p / lado), f = p - (c + .2 + .6 * vec2(acaso(c + 3.1), acaso(c + 71.7))) * lado;
      float h = acaso(c + 17.), t = acaso(c + 131.), r = raio * (.65 + .7 * t) * pixel;
      return step(1. - chance, h) * exp(-dot(f, f) / (r * r)) * (.18 + pow(acaso(c + 211.), 4.) * 1.3) * mix(vec3(.62, .76, 1.), vec3(1., .84, .64), t);
    }
    void main() {
      vec4 n = texture2D(nebulosa, (ceu + vec2(tempo * .035, 0.)) / ${LADO}. + .5);
      float pixel = fwidth(ceu.x) * densidade, fora = max(abs(plano.x), abs(plano.y)) - ${MEIO}., dentro = (1. - smoothstep(-1.5, 1.5, fora)) * veu;
      vec3 e = estrelas(ceu + vec2(tempo * .035, 0.), .62, .22 + n.a * .6, .62, pixel) * .55 + estrelas(ceu + vec2(tempo * .05, 9.), 1.7, .5, .80, pixel) + estrelas(ceu + vec2(tempo * .07, 31.), 5.3, .5, 1.25, pixel) * 1.5;
      vec3 cor = n.rgb * mix(1., .24, dentro) + e * mix(1., .30, dentro);
      gl_FragColor = vec4(cor * claridade, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb += (acaso(gl_FragCoord.xy) - .5) / 255.;
    }` });
const ceu = new T.Mesh(new T.PlaneGeometry(260, 260).rotateX(-Math.PI / 2), material);
ceu.position.y = -FUNDO; ceu.renderOrder = -2; cena.add(ceu);
// As estrelas guardam a distância entre si em pixels da tela, seja qual for o tamanho da casa
export function ajustaCeu(casa) { densidade.value = medida.densidade; grao.value = 4.6 / casa; malha.value = (1 / casa + 2 * FUNDO * Math.tan(camera.fov * Math.PI / 360) / medida.altura) / .0446; }
