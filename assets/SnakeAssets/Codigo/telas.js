import { vigiaLascas } from './lascas.js';
import { MODOS, controles } from './controles.js';
import { eu, ranking } from './ranking.js';
import { som } from './som.js';

export const $ = id => document.getElementById(id);
const numero = n => n.toLocaleString('pt-BR'), cria = (nome, classe, texto) => { const e = document.createElement(nome); if (classe) e.className = classe; if (texto !== undefined) e.textContent = texto; return e; };
export const tempo = ms => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

let sumir;
export function avisa(texto) { const a = $('aviso'); a.textContent = texto; a.classList.add('visivel'); clearTimeout(sumir); sumir = setTimeout(() => a.classList.remove('visivel'), 4500); }
export function mostra(nome) { document.body.dataset.tela = nome; for (const t of document.querySelectorAll('[data-tela-de]')) t.inert = !t.dataset.telaDe.split(' ').includes(nome); }

function linha(s, i, comData) {
  const l = cria('li', s.jogador === eu ? 'eu' : ''); l.append(cria('span', 'lugar', i + 1), cria('span', 'quem', s.nome));
  if (comData && s.quando && !isNaN(s.quando)) l.append(cria('span', 'quando', s.quando.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })));
  l.append(cria('span', 'quanto', numero(s.pontos))); return l;
}
const ninguem = () => cria('li', 'vazio', 'Ninguém pontuou ainda.');
export function preencheRanking() { $('lista-ranking').replaceChildren(...ranking.lista.length ? ranking.lista.map((s, i) => linha(s, i, true)) : [ninguem()]); }
// Cinco linhas que sempre incluem a do jogador. Com `registra`, o nome é digitado na própria linha.
const NO_FIM = 5;
export function preencheFim(pontos, registra) {
  const registro = $('registro'), lista = $('lista-fim'); registro.hidden = !registra; lista.after(registro);
  let minha = registra ? ranking.lista.findIndex(s => s.pontos < pontos) : ranking.lista.findIndex(s => s.jogador === eu && s.pontos === pontos);
  if (registra && minha < 0) minha = ranking.lista.length;
  const linhas = ranking.lista.map((s, i) => linha(s, registra && i >= minha ? i + 1 : i));
  if (registra) { const l = cria('li', 'minha'); l.append(cria('span', 'lugar', minha + 1), registro); linhas.splice(minha, 0, l); }
  const inicio = Math.max(0, minha + 1 - NO_FIM); lista.replaceChildren(...linhas.length ? linhas.slice(inicio, inicio + NO_FIM) : [ninguem()]);
}
export const origem = () => ranking.mundial ? '' : 'Sem conexão com o ranking mundial. Estes são os resultados deste aparelho.';

export function preencheControles() {
  $('modos').replaceChildren(...MODOS.map(m => {
    const b = cria('button', 'opcao'); b.id = `modo-${m.id}`; b.setAttribute('aria-pressed', controles.modo === m.id);
    b.append(cria('strong', '', m.nome), cria('span', '', m.texto)); if (controles.modo === m.id) b.firstChild.append(cria('em', '', ', em uso')); b.onclick = () => { controles.escolhe(m.id); som.toca('escolha'); preencheControles(); $('modos').children[MODOS.indexOf(m)].focus(); }; return b;
  }));
  vigiaLascas($('modos').children);
}
export function mostraSom() { for (const b of document.querySelectorAll('.som')) b.textContent = som.ligado ? 'Som ligado' : 'Som desligado'; }

const visto = {};
const troca = (id, v) => { if (visto[id] !== v) { visto[id] = v; $(id).textContent = v; } };
export function placar(jogo) {
  troca('pontos', numero(jogo.pontos)); troca('recorde', numero(Math.max(ranking.lista[0]?.pontos || 0, 0))); troca('tamanho', jogo.corpo.length);
  for (const [nome, cheio] of [['turbo', 5000], ['escudo', 10000]]) { const v = jogo[nome], e = $(`efeito-${nome}`); if (visto[nome] !== v > 0) { visto[nome] = v > 0; e.classList.toggle('ativo', v > 0); } if (v > 0) { troca(`resta-${nome}`, `${Math.ceil(v / 1000)} s`); e.style.setProperty('--resta', v / cheio); } }
}
