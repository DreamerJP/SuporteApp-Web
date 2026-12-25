import { toque } from './cena.js';
import { jogo } from './regras.js';

const $ = id => document.getElementById(id), DIRECOES = { cima: { x: 0, y: -1 }, baixo: { x: 0, y: 1 }, esquerda: { x: -1, y: 0 }, direita: { x: 1, y: 0 } };
const TECLAS = { arrowup: 'cima', w: 'cima', arrowdown: 'baixo', s: 'baixo', arrowleft: 'esquerda', a: 'esquerda', arrowright: 'direita', d: 'direita' };
export const MODOS = [
  { id: 'joystick', nome: 'Joystick na tela', texto: 'Toque na tela e arraste para virar.' },
  { id: 'swipe', nome: 'Deslizar', texto: 'Deslize o dedo para onde quer virar.' },
  { id: 'dpad', nome: 'Setas juntas', texto: 'As quatro setas ficam no canto da tela.' },
  { id: 'split', nome: 'Setas nos dois lados', texto: 'Para jogar com as duas mãos.' },
];
export const controles = {
  modo: MODOS.some(m => m.id === localStorage.getItem('snake_control_mode')) ? localStorage.getItem('snake_control_mode') : 'joystick',
  usaToque: toque,
  escolhe(id) { this.modo = id; localStorage.setItem('snake_control_mode', id); this.mostra(); },
  mostra() { const vale = jogo.jogando && this.usaToque; $('setas').hidden = !(vale && this.modo === 'dpad'); $('lados').hidden = !(vale && this.modo === 'split'); if (!vale) solta(); },
};
const joga = () => jogo.jogando && !jogo.pausado, rumo = (dx, dy) => Math.abs(dx) > Math.abs(dy) ? { x: Math.sign(dx), y: 0 } : { x: 0, y: Math.sign(dy) };

export function ligaControles({ pausa, tecla }) {
  addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') return;
    const k = e.key.toLowerCase();
    if (jogo.jogando && !e.repeat && [' ', 'p', 'escape'].includes(k)) { e.preventDefault(); return pausa(); }
    if (joga() && TECLAS[k]) { e.preventDefault(); return jogo.vira(DIRECOES[TECLAS[k]], e.timeStamp); }
    tecla(k, e);
  });
  for (const b of document.querySelectorAll('[data-rumo]')) b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (joga()) jogo.vira(DIRECOES[b.dataset.rumo], e.timeStamp); });
}

const base = $('dedo'), pino = $('pino'), ALCANCE = 52;
let toqueAtivo = null;
function solta() { toqueAtivo = null; base.hidden = true; }
addEventListener('touchstart', e => {
  if (!controles.usaToque) { controles.usaToque = true; controles.mostra(); }
  if (!joga() || e.target.closest('button')) return;
  const t = e.changedTouches[0]; toqueAtivo = { id: t.identifier, x: t.clientX, y: t.clientY, virou: false };
  if (controles.modo === 'joystick') { base.hidden = false; base.style.translate = `${t.clientX}px ${t.clientY}px`; pino.style.translate = '0 0'; }
}, { passive: true });
addEventListener('touchmove', e => {
  if (!toqueAtivo) return;
  e.preventDefault();
  const t = [...e.changedTouches].find(c => c.identifier === toqueAtivo.id); if (!t) return;
  const dx = t.clientX - toqueAtivo.x, dy = t.clientY - toqueAtivo.y, d = Math.hypot(dx, dy);
  if (controles.modo === 'joystick') { const k = Math.min(1, ALCANCE / (d || 1)); pino.style.translate = `${dx * k}px ${dy * k}px`; if (d > 20 && joga()) jogo.vira(rumo(dx, dy), e.timeStamp); }
}, { passive: false });
addEventListener('touchend', e => {
  if (!toqueAtivo) return;
  const t = [...e.changedTouches].find(c => c.identifier === toqueAtivo.id); if (!t) return;
  const dx = t.clientX - toqueAtivo.x, dy = t.clientY - toqueAtivo.y;
  if (controles.modo === 'swipe' && joga() && Math.hypot(dx, dy) >= 28) jogo.vira(rumo(dx, dy), e.timeStamp);
  solta();
});
addEventListener('touchcancel', solta);
