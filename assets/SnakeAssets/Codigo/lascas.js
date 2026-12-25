// Botões e placas são lascas de asteroide desenhadas na hora, no tamanho exato de cada um, com o texto escavado e pintado na pedra.
// Sem uma segunda tela gráfica disponível, fica valendo o visual simples do snake.css.
const tela = document.createElement('canvas'), gl = tela.getContext('webgl2', { premultipliedAlpha: false, preserveDrawingBuffer: true });
const VERTICE = `#version 300 es
  void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; gl_Position = vec4(p, 0., 1.); }`;
const PONTO = `#version 300 es
  precision highp float; out vec4 cor; uniform vec2 lado; uniform float densidade, semente, forte, calma, letreiro, fundo; uniform sampler2D letra, tinta;
  float acaso(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float ruido(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f); return mix(mix(acaso(i), acaso(i + vec2(1., 0.)), f.x), mix(acaso(i + vec2(0., 1.)), acaso(i + 1.), f.x), f.y); }
  float fractal(vec2 q, int n) { float s = 0., a = .5; for (int i = 0; i < n; i++) { s += ruido(q) * a; q = mat2(1.6, 1.2, -1.2, 1.6) * q + 7.3; a *= .5; } return s; }
  float contorno(vec2 p) { vec2 q = abs(p) - lado * .5 + 15.; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - 9. + (fractal(p / 34. + semente, 3) - .45) * 14. + (fractal(p / 8. + semente, 3) - .45) * 3.5; }
  // Letra solta: a própria forma do texto é a pedra
  float alturaLetra(vec2 p) { vec2 u = p / lado + .5; float b = log2(densidade); return 5. * textureLod(letra, u, b + 1.).r + 9. * textureLod(letra, u, b + 2.6).r + (fractal(p / 9. + semente * 3., 5) - .45) * 7.; }
  float altura(vec2 p) {
    if (letreiro > .5) return alturaLetra(p);
    float b = clamp(-contorno(p) / 13., 0., 1.), h = (fractal(p / 30. + semente * 3., 5) - .45) * 7. - abs(fractal(p / 17. + semente * 5., 4) - .45) * 6.;
    for (int i = 0; i < 7; i++) { float k = float(i) + semente * 9., r = 3. + 8. * pow(acaso(vec2(k, 3.)), 2.), t = length(p - (vec2(acaso(vec2(k, 1.)), acaso(vec2(k, 2.))) - .5) * lado) / r; if (t < 1.5) h += r * (t < 1. ? (t * t - 1.) * .34 + .06 : .06 * (1. - smoothstep(1., 1.5, t))); }
    return 12. * (1. - (1. - b) * (1. - b)) + h * mix(1., .5, calma) - textureLod(letra, p / lado + .5, log2(densidade) + .3).r * 8.;
  }
  void main() {
    vec2 p = gl_FragCoord.xy / densidade - lado * .5; p.y = -p.y;
    float d = contorno(p), e = .6; vec3 n = normalize(vec3(altura(p - vec2(e, 0.)) - altura(p + vec2(e, 0.)), altura(p - vec2(0., e)) - altura(p + vec2(0., e)), e * 1.6));
    float luz = max(dot(n, normalize(vec3(-.52, -.62, .72))), 0.), contra = max(dot(n, normalize(vec3(.6, .7, .3))), 0.), g = fractal(p / 3. + 9., 3);
    vec4 l = texture(letra, p / lado + .5);
    vec3 rocha = mix(vec3(.036, .032, .029), vec3(.100, .088, .074), fractal(p / 22. + semente, 4)) * (.75 + .5 * g) * mix(1., .58, fundo);
    vec3 c = rocha * (luz * 1.75 * vec3(1., .95, .86) + contra * .5 * vec3(.45, .62, 1.) + .10) * mix(1., mix(1., .40, calma), smoothstep(0., -18., d));
    float v = abs(fractal(p / 38. + semente * 7. + fractal(p / 16., 3) * .7, 4) - .47), longe = forte * (1. - l.b) * mix(1., smoothstep(-15., -7., d), calma);
    c = mix(c, vec3(1.3, .42, .05) * (.55 + g), smoothstep(.022, .004, v) * longe) + vec3(.28, .06, .005) * smoothstep(.075, 0., v) * longe;
    if (letreiro > .5) { cor = vec4(pow(mix(vec3(.30, .27, .23), vec3(.52, .47, .40), fractal(p / 22. + semente, 4)) * (.8 + .4 * g) * (luz * 1.75 * vec3(1., .95, .86) + contra * .5 * vec3(.45, .62, 1.) + .12), vec3(1. / 2.2)), l.g); return; }
    // Dentro da letra: a parede do lado do sol faz sombra no fundo, e a tinta falha onde a pedra é mais áspera
    float alcance = .5 + 2.9 * l.r, sombra = 0.; for (int i = 1; i < 4; i++) sombra += 1. - texture(letra, (p + vec2(-.64, -.77) * alcance * float(i) / 3.) / lado + .5).g;
    float gasto = smoothstep(.34, .56, fractal(p / 2.6 + semente, 4) + .10 * (1. - l.r));
    vec3 cavado = mix(rocha * 1.6, pow(texture(tinta, p / lado + .5).rgb, vec3(2.2)), mix(.55, 1., gasto)) * (.72 + .30 * luz) * (1. - sombra / 3. * mix(.35, .85, l.r));
    c = mix(c, cavado, l.g);
    cor = vec4(pow(c, vec3(1. / 2.2)), smoothstep(.7, -.7, d));
  }`;

// A placa de vídeo compila enquanto o resto carrega; só depois se pergunta se deu certo
let programa = gl?.createProgram(), pronta = false;
if (gl) {
  for (const [tipo, fonte] of [[gl.VERTEX_SHADER, VERTICE], [gl.FRAGMENT_SHADER, PONTO]]) { const s = gl.createShader(tipo); gl.shaderSource(s, fonte); gl.compileShader(s); gl.attachShader(programa, s); }
  gl.linkProgram(programa);
}
function prepara() {
  if (!gl.getProgramParameter(programa, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(programa)); programa = null; return; }
  gl.useProgram(programa); pronta = true;
  ['letra', 'tinta'].forEach((n, i) => {
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.uniform1i(gl.getUniformLocation(programa, n), i);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, i ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR);
    for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE);
  });
}

const novo = () => document.createElement('canvas').getContext('2d'), letra = novo(), tinta = novo(), prontas = new Map();
const PEDRA = 'button, .placa, h1';
// Cada palavra na posição em que o navegador a colocou. Pedra dentro de pedra cuida do próprio texto.
function palavras(e) {
  const base = e.getBoundingClientRect(), lista = [], r = document.createRange(), nos = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
  for (let n = nos.nextNode(); n; n = nos.nextNode()) {
    if (n.parentElement.closest(PEDRA) !== e) continue;
    const s = getComputedStyle(n.parentElement), corpo = parseFloat(s.fontSize); if (!corpo) continue;
    // O 2D não tem algarismos de largura fixa: vão um a um, centrados na casa que o navegador deu a cada um
    const fixo = s.fontVariantNumeric.includes('tabular');
    for (const m of n.data.matchAll(fixo ? /\d|[^\s\d]+/g : /\S+/g)) { r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); const q = r.getBoundingClientRect(); if (q.width) lista.push({ t: m[0], casa: fixo ? +q.width.toFixed(1) : 0, x: +(q.left - base.left).toFixed(1), y: +(q.top - base.top).toFixed(1), corpo, fonte: `${s.fontWeight} `, familia: s.fontFamily, cor: s.color }); }
  }
  return lista;
}
const GIRO = { cima: 0, direita: 1, baixo: 2, esquerda: 3 };
function simbolo(e, L, A) {
  const p = new Path2D(); if (e.dataset.rumo) { const m = new DOMMatrix().translate(L / 2, A / 2).rotate(GIRO[e.dataset.rumo] * 90), s = new Path2D('M0-11 13 10H-13z'); p.addPath(s, m); return p; }
  if (e.id !== 'pausar') return null;
  p.rect(L / 2 - 9, A / 2 - 9, 6, 18); p.rect(L / 2 + 3, A / 2 - 9, 6, 18); return p;
}
function pinta(e) {
  const L = e.offsetWidth, A = e.offsetHeight; if (!L || !A || gl.isContextLost()) return;
  const placa = e.matches('.placa'), forte = e.classList.contains('forte') || e.getAttribute('aria-pressed') === 'true', texto = palavras(e), sinal = texto.length ? null : simbolo(e, L, A);
  const chave = [L, A, forte, e.id || e.dataset.rumo || '', !!sinal, JSON.stringify(texto)].join(); if (e.dataset.lasca === chave) return;
  let imagem = placa ? null : prontas.get(chave);
  if (!imagem) {
    const d = Math.min(placa ? 2 : 3, Math.max(placa ? 1.5 : 2, devicePixelRatio)); tela.width = L * d; tela.height = A * d;
    for (const c of [letra, tinta]) { c.canvas.width = tela.width; c.canvas.height = tela.height; c.fillStyle = '#000'; c.fillRect(0, 0, tela.width, tela.height); c.scale(d, d); c.textBaseline = 'alphabetic'; c.lineJoin = 'round'; }
    // Vermelho: fundura; verde: contorno; azul: onde a lava não passa
    letra.globalCompositeOperation = 'lighter';
    const grava = (fundura, cor, desenha) => {
      letra.fillStyle = `rgb(${255 * fundura} 255 0)`; desenha(letra, 'fill');
      letra.fillStyle = letra.shadowColor = '#00f'; letra.shadowBlur = 20 * d; for (let i = 0; i < (forte ? 5 : 0); i++) desenha(letra, 'fill'); letra.shadowBlur = 0; letra.shadowColor = 'transparent';
      tinta.fillStyle = tinta.strokeStyle = cor; tinta.lineWidth = 3; desenha(tinta, 'stroke'); desenha(tinta, 'fill');
    };
    for (const { t, casa, x, y, corpo, fonte, familia, cor } of texto) { letra.font = tinta.font = `${fonte}${corpo}px ${familia}`; const m = letra.measureText(t), base = y + m.fontBoundingBoxAscent, inicio = casa ? x + (casa - m.width) / 2 : x; grava(Math.min(1, Math.max(.22, (corpo - 12) / 14)), cor, (c, modo) => c[`${modo}Text`](t, inicio, base)); }
    if (sinal) grava(1, getComputedStyle(e).color, (c, modo) => c[modo](sinal));
    gl.viewport(0, 0, tela.width, tela.height);
    [letra, tinta].forEach((c, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c.canvas); }); gl.activeTexture(gl.TEXTURE0); gl.generateMipmap(gl.TEXTURE_2D);
    const semente = 1 + [...(e.id || e.dataset.rumo || e.closest('[data-tela-de]')?.dataset.telaDe + e.textContent.slice(0, 6))].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 997, 7) / 23;
    gl.uniform2f(gl.getUniformLocation(programa, 'lado'), L, A);
    for (const [n, v] of Object.entries({ densidade: d, semente, forte: +forte, calma: +(placa || e.matches('.opcao')), letreiro: +e.matches('h1'), fundo: +placa })) gl.uniform1f(gl.getUniformLocation(programa, n), v);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (placa) {
      let fundo = e.querySelector(':scope > canvas'); if (!fundo) e.prepend(fundo = document.createElement('canvas'));
      fundo.width = tela.width; fundo.height = tela.height; fundo.getContext('2d').drawImage(tela, 0, 0);
    } else { if (prontas.size > 80) prontas.clear(); prontas.set(chave, imagem = `url(${tela.toDataURL()}) center / 100% 100% no-repeat`); }
  }
  e.dataset.lasca = chave; e.classList.add('gravada'); e.style.background = imagem || 'none';
}

const espera = new Set(); let marcado = false;
function trabalha() {
  const fim = performance.now() + 6;
  for (const e of espera) { espera.delete(e); if (e.isConnected) pinta(e); if (performance.now() > fim) break; }
  marcado = espera.size > 0; if (marcado) requestAnimationFrame(trabalha);
}
const agenda = e => { espera.add(e); if (!marcado) { marcado = true; requestAnimationFrame(trabalha); } };
const tamanho = new ResizeObserver(l => l.forEach(m => agenda(m.target)));
const conteudo = new MutationObserver(l => { for (const m of l) { const e = (m.target.closest ? m.target : m.target.parentElement)?.closest(PEDRA); if (e) agenda(e); } });
export async function vigiaLascas(elementos) {
  if (!gl) return;
  await Promise.all(['400 20px Russo', '400 20px Jost'].map(f => document.fonts.load(f))).catch(() => {});
  if (!pronta) prepara(); if (!programa) return;
  for (const e of elementos) { tamanho.observe(e); conteudo.observe(e, { childList: true, characterData: true, subtree: true, attributeFilter: ['class', 'hidden'] }); }
}
