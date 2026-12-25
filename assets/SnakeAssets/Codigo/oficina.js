import { PINTURA } from './pintura.js';

// As texturas são calculadas ponto a ponto. Vão para ajudantes em paralelo, para a tela não travar enquanto isso.
const fila = [], livres = [], TOTAL = Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 2) - 1));
let endereco, abertos = 0;
function abre() {
  try { const a = new Worker(endereco ??= URL.createObjectURL(new Blob([AJUDANTE], { type: 'text/javascript' }))); abertos++; return a; } catch { return null; }
}
function anda() {
  while (fila.length) {
    const a = livres.pop() || (abertos < TOTAL ? abre() : null);
    if (!a) { if (!abertos) { const p = fila.shift(); setTimeout(() => sozinho(p)); continue; } return; }
    const p = fila.shift();
    a.onmessage = e => { livres.push(a); p.pronto(e.data); anda(); };
    a.onerror = e => { e.preventDefault(); a.terminate(); abertos--; sozinho(p); anda(); };
    a.postMessage({ tipo: p.tipo, i: p.i, dados: p.dados });
  }
}
// Sem ajudante disponível, a conta é feita aqui mesmo
function sozinho(p) { try { p.pronto(PINTURA[p.tipo](p.i, p.dados)); } catch (e) { p.falhou(e); } }
export const pinta = (tipo, i, dados) => new Promise((pronto, falhou) => { fila.push({ tipo, i, dados, pronto, falhou }); anda(); });
export function encerra() { for (const a of livres.splice(0)) { a.terminate(); abertos--; } URL.revokeObjectURL(endereco); endereco = null; }
