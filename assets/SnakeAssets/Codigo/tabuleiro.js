import { limita } from './contas.js';
import { CASAS, MEIO } from './cena.js';
import { passoEntre } from './regras.js';
import { apagaMarcas, marcaCasa } from './rastro.js';

const FIM_DO_RABO = .2, CURVA = Math.PI / 4, FUTURO = 1e9;
const centro = c => ({ x: c.x + .5 - MEIO, z: c.y + .5 - MEIO });
const mesma = (a, b) => a.x === b.x && a.y === b.y;
const atravessa = (a, b) => Math.abs(a.x - b.x) > 1 || Math.abs(a.y - b.y) > 1;

// Ponto do caminho dentro de uma casa: `q` vai da entrada (0) à saída (1), em reta ou num quarto de volta
function naCasa(casa, entra, sai, q) {
  const c = centro(casa);
  if (mesma(entra, sai)) return { x: c.x + sai.x * (q - .5), z: c.z + sai.y * (q - .5), fx: sai.x, fz: sai.y };
  const f = q * Math.PI / 2, co = Math.cos(f), se = Math.sin(f);
  return { x: c.x - .5 * entra.x + .5 * sai.x + .5 * (entra.x * se - sai.x * co), z: c.z - .5 * entra.y + .5 * sai.y + .5 * (entra.y * se - sai.y * co), fx: entra.x * co + sai.x * se, fz: entra.y * co + sai.y * se };
}

export const pescoco = { x: 0, z: 0, fx: 1, fz: 0 }, rabo = { x: 0, z: 0 };
// O pescoço percorre a casa anterior enquanto a cabeça ocupa a casa nova: o desenho termina o passo onde a regra já está
export function desenhaCobra(cobra, jogo) {
  const h = jogo.historia, p = limita(jogo.fracao), n = jogo.corpo.length;
  let resta = jogo.antes - 1 + p * (n - jogo.antes) - FIM_DO_RABO, q = p;
  cobra.comeca();
  let sai = passoEntre(h[1], h[0]);
  for (let i = 1; resta > 0 && i < h.length - 1; i++) {
    const entra = passoEntre(h[i + 1], h[i]), reta = mesma(entra, sai), comp = reta ? 1 : CURVA, fim = Math.max(0, q - resta), partes = reta ? 1 : 5;
    const de = naCasa(h[i], entra, sai, q);
    if (i === 1) { Object.assign(pescoco, de); cobra.abreTrecho(de.x, de.z, { x: de.fx, y: de.fz }, false); }
    for (let k = 1; k <= partes && q > fim; k++) { const a = q + (fim - q) * k / partes, r = naCasa(h[i], entra, sai, a); cobra.segue(r.x, r.z, r.fx, r.fz, (q - fim) * comp / partes); rabo.x = r.x; rabo.z = r.z; }
    resta -= q - fim; q = 1;
    if (resta > 0 && atravessa(h[i + 1], h[i])) { cobra.fechaTrecho(); const o = naCasa(h[i + 1], entra, entra, 1); cobra.abreTrecho(o.x, o.z, entra, true); }
    sai = entra;
  }
  const total = cobra.s; cobra.fechaTrecho(); cobra.termina(total);
  const { x, z, fx, fz } = pescoco, d = passoEntre(h[1], h[0]);
  cobra.poeCabeca(0, x, z, fx, fz); cobra.poeCabeca(1, x - d.x * CASAS, z - d.y * CASAS, fx, fz, atravessa(h[1], h[0]));
}
export function marcaPasso(jogo, saiu, agora) {
  const h = jogo.historia; marcaCasa(h[1].x, h[1].y, passoEntre(h[2], h[1]), passoEntre(h[1], h[0]), FUTURO);
  if (!saiu) return;
  const i = h.findIndex((c, k) => k >= jogo.corpo.length && mesma(c, saiu));
  if (i > 0 && h[i + 1] && !jogo.corpo.some(c => mesma(c, saiu))) marcaCasa(saiu.x, saiu.y, passoEntre(h[i + 1], h[i]), passoEntre(h[i], h[i - 1]), agora);
}
export { apagaMarcas };
