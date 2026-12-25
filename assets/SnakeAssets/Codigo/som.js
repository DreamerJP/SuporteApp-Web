// A música vai com sobra dos dois lados porque o mp3 acrescenta silêncio nas pontas: a volta é cortada dentro da sobra
const NOMES = ['comeu', 'turbo', 'escudo', 'pontos', 'fim', 'vitoria', 'inicio', 'escolha', 'chegada', 'racha', 'abriu', 'musica'], VOLTA = 102.4, INICIO = .3;
const VOLUME = { comeu: .55, turbo: .50, escudo: .60, pontos: .60, fim: .75, vitoria: .75, inicio: .55, escolha: .60, chegada: .75, racha: .75, abriu: .80 };
// Volume e corte do filtro da música em cada momento
const CLIMA = { toca: [.23, 16000], abafa: [.12, 520], para: [0, 520] };
const prontos = {};
let ctx, geral, musica, volume, corte, clima = 'para', desliga;

const leitor = new OfflineAudioContext(2, 1, 44100);
const carrega = async nome => { try { prontos[nome] = await leitor.decodeAudioData(await (await fetch(new URL(`./Audio/${nome}.mp3`, import.meta.url))).arrayBuffer()); if (nome === 'musica') segue(); } catch (e) { console.warn(`Som ${nome} indisponível:`, e); } };
Promise.all(NOMES.slice(0, -1).map(carrega)).then(() => carrega('musica'));

function liga() {
  if (!ctx) {
    ctx = new AudioContext({ latencyHint: 'interactive' }); geral = ctx.createGain(); geral.gain.value = +som.ligado;
    const teto = ctx.createDynamicsCompressor(); Object.assign(teto.threshold, { value: -8 }); teto.ratio.value = 6; teto.attack.value = .004; teto.release.value = .18;
    volume = ctx.createGain(); volume.gain.value = 0; corte = ctx.createBiquadFilter(); corte.frequency.value = 520;
    corte.connect(volume).connect(geral).connect(teto).connect(ctx.destination); segue();
  }
  if (ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {});
}
function segue() {
  if (!ctx) return;
  clearTimeout(desliga); const [v, f] = CLIMA[clima], t = ctx.currentTime;
  if (clima !== 'para' && !musica && prontos.musica) { musica = ctx.createBufferSource(); Object.assign(musica, { buffer: prontos.musica, loop: true, loopStart: INICIO, loopEnd: INICIO + VOLTA }); musica.connect(corte); musica.start(0, INICIO); }
  volume.gain.setTargetAtTime(v, t, clima === 'toca' ? .5 : .25); corte.frequency.setTargetAtTime(f, t, .18);
  if (clima === 'para') desliga = setTimeout(() => { musica?.stop(); musica = null; }, 1500);
}
// O navegador só libera som depois de um toque ou tecla
for (const e of ['pointerdown', 'pointerup', 'keydown', 'click']) addEventListener(e, liga, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : ctx.resume().catch(() => {}); });

export const som = {
  ligado: true,
  alterna() { this.ligado = !this.ligado; if (ctx) geral.gain.setTargetAtTime(+this.ligado, ctx.currentTime, .04); },
  toca(nome, tom = 0) {
    if (!ctx && navigator.userActivation?.hasBeenActive) liga();
    if (!this.ligado || !ctx || !prontos[nome]) return;
    const s = ctx.createBufferSource(), v = ctx.createGain(); s.buffer = prontos[nome]; s.playbackRate.value = 2 ** (tom / 12); v.gain.value = VOLUME[nome]; s.connect(v).connect(geral); s.start();
  },
  musica(novo) { if (novo !== clima) { clima = novo; segue(); } },
  get estado() { return { ctx: ctx?.state, clima, tocando: !!musica, volume: volume?.gain.value, corte: corte?.frequency.value, prontos: Object.keys(prontos) }; },
};
