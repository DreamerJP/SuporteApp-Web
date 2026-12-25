import * as T from 'three';
import { limita } from './contas.js';
import { MEIO, camera, cena, enquadra, gl, medida, naTela, quadro, redimensiona, relogio, semMovimento, sol, vigiaRitmo } from './cena.js';
import { Cobra, preparaSkin } from './cobra.js';
import { TOTAL_ASTEROIDES, atualizaAsteroides, montaAsteroides } from './asteroides.js';
import { controles, ligaControles } from './controles.js';
import { CORES, MODELOS, atualizaEfeitos, limpaEfeitos, retratos } from './efeitos.js';
import { ajustaCeu, claridade, pintaNebulosa, veu } from './espaco.js';
import { jogo } from './regras.js';
import { RESTOS, TOTAL_PLANETAS, atualizaPlanetas, limpaPlanetas, modelos, montaPlaneta } from './planetas.js';
import { atualizaPoeira, levanta } from './poeira.js';
import { vigiaLascas } from './lascas.js';
import { encerra } from './oficina.js';
import { mostraPresente, presenteAbre, presenteChega, presenteEspera, presenteForca } from './presente.js';
import { eu, ranking } from './ranking.js';
import { SKINS } from './skins.js';
import { som } from './som.js';
import { apagaMarcas, desenhaCobra, marcaPasso, pescoco, rabo } from './tabuleiro.js';
import { $, avisa, mostra, mostraSom, origem, placar, preencheControles, preencheFim, preencheRanking, tempo } from './telas.js';

const POEIRA = [0xffe2b0, 0x9db8ff, 0xe8ecff], LIDER = 4, PRESENTE = 5, soma = (o, k, alvo, dt, f) => o[k] = alvo + (o[k] - alvo) * Math.exp(-f * dt);
let skin = limita(parseInt(localStorage.getItem('snake_selected_skin')) || 0, 0, SKINS.length - 1), viagem = 1, presente = null;
const cobra = new Cobra(), vitrine = SKINS.map((_, i) => ({ cobra: new Cobra(), fase: i * 1.7, avanco: 0, luz: 1 }));
cobra.grupo.visible = false;

// Skins
const presa = i => i === LIDER ? !ranking.lider : i === PRESENTE && localStorage.getItem('snake_has_gift_skin') !== 'true';
const MOTIVO = { [LIDER]: 'Esta skin é exclusiva do líder do ranking mundial.', [PRESENTE]: 'Esta skin só é liberada por presente.' };
function escolhe(i) {
  if (presa(i)) { $('recado').textContent = MOTIVO[i]; return; }
  skin = i; localStorage.setItem('snake_selected_skin', i); som.toca('escolha'); $('recado').textContent = ''; marcaVitrine();
}
const botoes = SKINS.map((_, i) => { const b = document.createElement('button'); b.onclick = () => escolhe(i); $('vitrine').append(b); return b; });
function marcaVitrine() { botoes.forEach((b, i) => { b.setAttribute('aria-pressed', i === skin); b.setAttribute('aria-label', `Skin ${i + 1}${presa(i) ? ', bloqueada' : ''}`); b.classList.toggle('presa', presa(i)); }); }

// Enquadramento do menu e do jogo para o tamanho da tela
let refaz = false, doMenu, doJogo, doPresente, passoVitrine = 2.5, compVitrine = 8;
function mede() {
  if (!redimensiona(refaz)) return false;
  refaz = false;
  const { largura: L, altura: A, emPe } = medida, raiz = document.documentElement.style, deitado = !emPe && A < 520;
  document.body.classList.toggle('em-pe', emPe); document.body.classList.toggle('deitado', deitado);
  const topo = emPe ? 84 : 0, casa = emPe ? Math.min(L / 21.2, (A - topo - 200) / 21.2) : Math.min(A / 21.5, (L - 232) / 25.3), lado = casa * 21.3;
  doJogo = { casa, x: L / 2, y: emPe ? topo + lado / 2 + Math.max(0, (A - topo - lado - 270) * .3) : A / 2 }; ajustaCeu(casa);
  raiz.setProperty('--casa', `${casa}px`); raiz.setProperty('--lado', `${(L - lado) / 2}px`); raiz.setProperty('--chao', `${doJogo.y + lado / 2}px`);
  const faixa = deitado ? L * .52 : Math.min(L * (emPe ? .94 : .72), 1180), alto = A * (deitado ? .80 : emPe ? .44 : .46);
  passoVitrine = 2.15; const c = faixa / (passoVitrine * 6); compVitrine = limita(alto / c - 1.6, 4, 15);
  doMenu = { casa: c, x: L / 2, y: A * (deitado ? .50 : emPe ? .455 : .50) };
  doPresente = { casa: Math.min(L * .92 / 6.6, A * (deitado ? .50 : .42) / 3.9), x: L / 2, y: A * (deitado ? .27 : emPe ? .33 : .32) };
  botoes.forEach((b, i) => { const w = c * passoVitrine; Object.assign(b.style, { left: `${doMenu.x + (i - 3) * w}px`, top: `${doMenu.y - alto / 2}px`, width: `${w}px`, height: `${alto}px` }); });
  raiz.setProperty('--vitrine-fim', `${doMenu.y + alto / 2}px`);
  return true;
}

// Andamento
const tela = () => document.body.dataset.tela, noTabuleiro = () => ['jogo', 'pausa', 'fim'].includes(tela());
let morte = 0, lida, pronto = false;
async function joga() {
  if (!pronto) { $('recado').textContent = 'Preparando a partida.'; await preparo; $('recado').textContent = ''; if (tela() !== 'menu') return; }
  jogo.comeca(); limpaPlanetas(); limpaEfeitos(); apagaMarcas(); cobra.veste(skin);
  cobra.comuns.luz.value = 1; bojos.length = 0; morte = 0;
  som.toca('inicio'); som.musica('toca'); refeicao = { quando: 0, nota: 0 }; mostra('jogo'); controles.mostra(); document.activeElement?.blur();
  $('ajuda').textContent = controles.usaToque ? { joystick: 'Toque e arraste para virar.', swipe: 'Deslize o dedo para virar.' }[controles.modo] || '' : 'Use as setas ou WASD para virar.';
  $('ajuda').classList.remove('lida'); clearTimeout(lida); lida = setTimeout(() => $('ajuda').classList.add('lida'), 7000);
}
function pausa(vale = !jogo.pausado) { jogo.ate(performance.now()); if (!jogo.jogando || vale === jogo.pausado) return; jogo.pausado = vale; som.musica(vale ? 'abafa' : 'toca'); mostra(vale ? 'pausa' : 'jogo'); if (vale) $('continuar').focus({ focusVisible: false }); }
async function vaiAoMenu() { jogo.jogando = false; jogo.pausado = false; som.musica('para'); controles.mostra(); mostra('menu'); await ranking.busca(); confereLider(); }
function confereLider() {
  // Só troca a skin quando o ranking respondeu: sem conexão não dá para saber quem lidera
  if (ranking.mundial && skin === LIDER && !ranking.lider) { skin = 0; localStorage.setItem('snake_selected_skin', 0); }
  marcaVitrine();
}
async function abreRanking() { mostra('ranking'); $('lista-ranking').replaceChildren(); $('origem-ranking').textContent = 'Carregando.'; await ranking.busca(); confereLider(); preencheRanking(); $('origem-ranking').textContent = origem(); }

// Planetas comidos em sequência sobem e descem a escala, na mesma tonalidade da música
const ESCALA = [0, 2, 4, 7, 9, 12, 9, 7, 4, 2]; let refeicao = { quando: 0, nota: 0 };
const bojos = [];
jogo.avisos = {
  comeu(p) { p.comido = true; refeicao = { quando: jogo.tempo, nota: refeicao.quando && jogo.tempo - refeicao.quando < 4000 ? (refeicao.nota + 1) % ESCALA.length : 0 }; som.toca('comeu', ESCALA[refeicao.nota]); bojos.unshift({ s: -1.2, p }); bojos.length = Math.min(4, bojos.length); setTimeout(() => levanta(p.x + .5 - MEIO, p.y + .5 - MEIO, [...RESTOS[p.tipo], ...RESTOS[p.tipo], POEIRA[0]], 16, { tamanho: .13 }), 45); },
  pegou(e) { som.toca(e.tipo); levanta(e.x + .5 - MEIO, e.y + .5 - MEIO, [CORES[e.tipo], POEIRA[2]], 14, { tamanho: .11 }); },
  andou(saiu) { marcaPasso(jogo, saiu, relogio.value); if (jogo.turbo > 0) levanta(rabo.x, rabo.z, POEIRA, 3, { forca: .8, tamanho: .09 }); },
  acabou(venceu) { som.musica('abafa'); som.toca(venceu ? 'vitoria' : 'fim'); morte = venceu ? 0 : 1; levanta(pescoco.x + pescoco.fx, pescoco.z + pescoco.fz, POEIRA, venceu ? 60 : 34, { forca: 2.4, tamanho: .14 }); controles.mostra(); setTimeout(() => fim(venceu), 900); },
};
async function fim(venceu) {
  if (!jogo.acabou) return;
  $('fim-titulo').textContent = venceu ? 'Você venceu' : 'Fim de jogo';
  $('fim-pontos').textContent = jogo.pontos.toLocaleString('pt-BR');
  $('fim-dados').textContent = `${jogo.comidos} ${jogo.comidos === 1 ? 'planeta' : 'planetas'}, tamanho ${jogo.corpo.length}, ${tempo(jogo.tempo)}`;
  $('registro').hidden = true; $('lista-fim').after($('registro')); $('lista-fim').replaceChildren(); $('chamada').textContent = ''; $('envio').textContent = 'Carregando o ranking.'; mostra('fim');
  await ranking.busca(); confereLider(); if (!jogo.acabou) return;
  const entrou = ranking.entra(jogo.pontos); $('salvar').disabled = false; $('salvar').textContent = 'Salvar'; $('jogar-de-novo').classList.toggle('forte', !entrou); preencheFim(jogo.pontos, entrou);
  $('chamada').textContent = !entrou ? '' : ranking.mundial ? ranking.lista[0]?.pontos >= jogo.pontos ? 'Digite seu nome para entrar no ranking.' : 'Novo recorde mundial.' : 'Digite seu nome para guardar o resultado.';
  $('envio').textContent = origem();
}
$('registro').onsubmit = async e => {
  e.preventDefault();
  const nome = ($('nome').value.trim().toUpperCase() || 'ANON').slice(0, 10), pontos = jogo.pontos, b = $('salvar'), partida = jogo.corpo;
  b.disabled = true; b.textContent = 'Enviando'; ranking.guarda(nome, pontos);
  let texto;
  try { texto = await ranking.envia(nome, pontos, () => avisa('Sua pontuação chegou ao ranking mundial.')) === 'enviado' ? 'Pontuação enviada ao ranking mundial.' : 'O ranking não respondeu. Deixe o jogo aberto: o envio termina quando a conexão voltar.'; }
  catch { texto = 'Não foi possível enviar ao ranking mundial. O resultado ficou guardado neste aparelho.'; }
  if (jogo.corpo !== partida || !jogo.acabou) return avisa(texto);
  const erraria = ranking.lider; await ranking.busca(); confereLider(); if (jogo.corpo !== partida) return;
  $('jogar-de-novo').classList.add('forte'); preencheFim(pontos, false); $('chamada').textContent = ''; $('envio').textContent = texto;
  if (ranking.lider && !erraria) avisa('Você é o líder mundial. A skin de campeão está liberada.');
};

let ganhou = false;
async function procuraPresente() {
  try { presente = await ranking.presente(); } catch { return; }
  if (presente && tela() === 'menu') { $('mensagem-presente').textContent = presente.message || 'Alguém mandou um presente para você.'; ganhou = false; presenteChega(); mostra('presente'); som.toca('chegada'); }
}
$('abrir-presente').onclick = async () => {
  if (!presente) return mostra('menu');
  const b = $('abrir-presente'); b.disabled = true; presenteForca(); som.toca('racha');
  try { await Promise.all([ranking.resgata(presente.id), new Promise(r => setTimeout(r, 1000))]); } catch { b.disabled = false; presenteEspera(); $('mensagem-presente').textContent = 'Não foi possível abrir agora. Confira a conexão e tente de novo.'; return; }
  if (presente.type === 'skin') { localStorage.setItem('snake_has_gift_skin', 'true'); skin = PRESENTE; localStorage.setItem('snake_selected_skin', PRESENTE); }
  ganhou = presente.type === 'skin'; presente = null; marcaVitrine(); presenteAbre(); som.toca('abriu');
  $('titulo-presente').textContent = ganhou ? 'Skin nova liberada' : 'Presente resgatado'; $('mensagem-presente').textContent = ganhou ? 'Ela já está em uso.' : ''; b.textContent = 'Continuar'; b.disabled = false;
};

// Desenho
const vista = { casa: 0, x: 0, y: 0 };
function desenhaVitrine(dt, some) {
  vitrine.forEach((v, i) => {
    v.cobra.grupo.visible = some < 1; if (some >= 1 || v.cobra.skin < 0) return;
    const ativa = i === skin; soma(v, 'avanco', ativa ? .75 : 0, dt, 5); soma(v, 'luz', presa(i) ? .13 : ativa ? 1 : .68, dt, 6);
    if (ativa && !semMovimento) v.fase += dt * 1.1;
    const x0 = (i - 2.5) * passoVitrine, z0 = -compVitrine / 2 + 1.1 - v.avanco, n = Math.ceil(compVitrine * 6), pontos = [];
    for (let k = 0; k <= n; k++) { const d = k / n * (compVitrine - 1.1); pontos.push({ x: x0 + Math.sin(d * 1.15 + v.fase) * .40 * limita(d / 1.2 + .25), z: z0 + d }); }
    v.cobra.comuns.luz.value = v.luz * (1 - some); v.cobra.desenhaLivre(pontos);
  });
}
// Depois de aberto, a skin sai do meteoro e nada em volta dele
function desenhaPresente(dt, agora) {
  const sim = tela() === 'presente', { casa } = vista, t = mostraPresente(sim, dt, agora, { x: medida.largura / casa / 2 + 2, z: medida.altura / casa / 2 + 2 }, ganhou), v = vitrine[PRESENTE].cobra;
  if (t < 0 || !ganhou || v.skin < 0) return;
  const sai = 1 - Math.exp(-t * 2.2), rx = 2.35 * (.25 + .75 * sai), rz = 1.35 * (.25 + .75 * sai), volta = Math.PI * (rx + rz), fim = Math.min(volta * .80, 9.4) * sai + .8, a0 = (semMovimento ? 0 : t * 1.5) + 1, pontos = [];
  for (let k = 0, n = Math.ceil(fim * 7); k <= n; k++) { const a = a0 - k / n * fim / volta * Math.PI * 2, r = 1 + Math.sin(a * 5) * .045; pontos.push({ x: Math.cos(a) * rx * r, z: Math.sin(a) * rz * r }); }
  v.grupo.visible = true; v.comuns.luz.value = 1; v.desenhaLivre(pontos);
}
let antes = 0, parado = 0, quadros = 0, contagem = 0;
const medidor = new URLSearchParams(location.search).has('fps') ? $('fps') : null; if (medidor) medidor.hidden = false;
function desenha(agora) {
  requestAnimationFrame(desenha);
  const dt = Math.min((agora - antes) / 1000, .2); antes = agora; jogo.ate(agora);
  const mudou = mede(); parado = jogo.pausado ? parado + dt : 0;
  if (medidor && (quadros++, agora - contagem > 500)) { medidor.textContent = `${Math.round(quadros * 1000 / (agora - contagem))} quadros por segundo`; quadros = 0; contagem = agora; }
  // Em pausa a imagem não muda: basta manter a última
  if (parado > 1 && !mudou) return;
  if (pronto) vigiaRitmo(dt); if (!jogo.pausado) relogio.value += dt;
  viagem = limita(viagem + (noTabuleiro() ? dt : -dt) / (semMovimento ? .01 : .75)); const t = viagem * viagem * (3 - 2 * viagem);
  for (const k of ['casa', 'x', 'y']) { const de = (tela() === 'presente' ? doPresente : doMenu)[k]; vista[k] = de + (doJogo[k] - de) * t; } enquadra(vista);
  claridade.value = 1; veu.value = t; atualizaAsteroides(relogio.value, t);
  // A partida só anda depois que a câmera chega
  jogo.solto = viagem >= 1 && noTabuleiro();
  const some = limita(t * 2.2); desenhaVitrine(dt, tela() === 'presente' ? 1 : some); desenhaPresente(dt, agora / 1000);
  cobra.grupo.visible = noTabuleiro() && t > .3;
  if (noTabuleiro()) {
    if (jogo.corpo.length) {
      const passou = jogo.pausado ? 0 : dt / (jogo.turbo > 0 ? .0525 : .105);
      for (const b of bojos) b.s += passou * 1.15; cobra.comuns.bojos.value = [0, 1, 2, 3].map(i => bojos[i]?.s ?? -99);
      soma(cobra.comuns.escudo, 'value', jogo.escudo > 1500 || jogo.escudo > 0 && Math.sin(agora / 70) > 0 ? 1 : 0, dt, 14); soma(cobra.comuns.turbo, 'value', jogo.turbo > 0 ? 1 : 0, dt, 10);
      if (morte) soma(cobra.comuns.luz, 'value', .35, dt, 3);
      desenhaCobra(cobra, jogo); placar(jogo);
    }
    atualizaPlanetas(dt, jogo, relogio.value); atualizaEfeitos(dt, jogo, relogio.value);
  } else if (viagem < .4) { limpaPlanetas(); limpaEfeitos(); }
  atualizaPoeira(jogo.pausado ? 0 : dt);
  gl.render(cena, camera);
}

for (const [id, f] of Object.entries({ jogar: joga, 'jogar-de-novo': joga, 'ver-controles': () => { preencheControles(); mostra('controles'); }, 'ver-ranking': abreRanking, pausar: () => pausa(true), continuar: () => pausa(false), 'sair-pausa': vaiAoMenu, 'sair-fim': vaiAoMenu })) $(id).onclick = f;
for (const b of document.querySelectorAll('.voltar')) b.onclick = () => mostra('menu');
for (const b of document.querySelectorAll('.som')) b.onclick = () => { som.alterna(); mostraSom(); };
$('cena').addEventListener('click', () => { if (controles.usaToque && jogo.jogando) pausa(); });
$('tela-pausa').addEventListener('click', e => { if (controles.usaToque && !e.target.closest('button')) pausa(false); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pausa(true); });
ligaControles({ pausa: () => pausa(), tecla(k, e) {
  if (k === 'escape' && ['controles', 'ranking'].includes(tela())) mostra('menu');
  if (tela() !== 'menu') return;
  if (k === 'arrowleft' || k === 'arrowright') { let i = skin; do i = (i + (k === 'arrowleft' ? -1 : 1) + SKINS.length) % SKINS.length; while (presa(i)); escolhe(i); }
  if (k === 'enter' && e.target === document.body) joga();
} });

// Deixa prontos na placa de vídeo os planetas e os bônus: assim o primeiro a aparecer não engasga a partida
async function aquece() {
  const g = new T.Group(); for (const { geometria, material } of modelos) { const m = new T.Mesh(geometria, material); m.receiveShadow = true; g.add(m); for (const t of [material.map, material.emissiveMap]) gl.initTexture(t); }
  for (const m of Object.values(MODELOS)) g.add(m.clone());
  cena.add(g); try { await gl.compileAsync(cena, camera); } finally { cena.remove(g); }
}
let preparo;
async function abre() {
  $('numero').textContent = eu; mostraSom(); marcaVitrine(); mede(); viagem = 0;
  const veste = async (i, luz) => { await preparaSkin(i); vitrine[i].luz = luz; vitrine[i].cobra.veste(i); }, conta = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const primeira = veste(skin, 1), resto = Promise.all([...SKINS.keys()].filter(i => i !== skin).map(i => veste(i, 0)));
  preparo = Promise.all([primeira, resto, ...conta(TOTAL_PLANETAS, montaPlaneta), ...conta(TOTAL_ASTEROIDES, montaAsteroides)]).then(async () => {
    encerra(); await aquece();
    for (const [tipo, imagem] of Object.entries(retratos(['turbo', 'escudo']))) $(`efeito-${tipo}`).style.setProperty('--icone', `url(${imagem})`);
    refaz = pronto = true;
  });
  preparo.catch(() => {});
  pintaNebulosa(); await primeira; await gl.compileAsync(cena, camera);
  vigiaLascas(document.querySelectorAll('nav button, #pausar, #salvar, [data-rumo], .placa, h1'));
  mostra('menu'); requestAnimationFrame(t => { antes = contagem = t; desenha(t); $('abertura').classList.add('saiu'); });
  await preparo; await ranking.busca(); confereLider(); procuraPresente();
}
abre().catch(e => { console.error(e); window.semCena(); });
if (TESTE) window.jogoCosmico = { som, jogo, quadro, cobra, vitrine, gl, ranking, controles, cena, camera, sol, T, naTela, preparaSkin };
