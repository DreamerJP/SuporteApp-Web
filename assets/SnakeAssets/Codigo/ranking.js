const GUARDADOS = 'snake_highscores', PRAZO = 8000;
const limpa = lista => (Array.isArray(lista) ? lista : []).map(s => ({ nome: String(s?.name ?? '').slice(0, 10) || 'ANON', pontos: Number(s?.score) || 0, jogador: String(s?.playerId ?? ''), quando: s?.timestamp?.toDate ? s.timestamp.toDate() : s?.timestamp ? new Date(s.timestamp) : null }));
const comPrazo = p => Promise.race([p, new Promise((_, n) => setTimeout(() => n(new Error('prazo')), PRAZO))]);
const banco = async () => { for (let i = 0; !window.FB && i < 15 && navigator.onLine; i++) await new Promise(r => setTimeout(r, 400)); if (!window.FB) throw new Error('sem banco'); return window.FB; };
const doAparelho = () => { try { return JSON.parse(localStorage.getItem(GUARDADOS)) || []; } catch { return []; } };

export const eu = (() => { let id = localStorage.getItem('snake_player_id'); if (!id || id.length !== 5) { id = String(Math.floor(10000 + Math.random() * 90000)); localStorage.setItem('snake_player_id', id); } return id; })();
export const ranking = {
  lista: limpa(doAparelho()), mundial: false, lider: false,
  // `mundial` diz de onde veio a lista: do banco ou só deste aparelho
  async busca() {
    try { this.lista = limpa(await comPrazo((await banco()).fetch())); this.mundial = true; this.lider = this.lista[0]?.jogador === eu; }
    catch { this.lista = limpa(doAparelho()); this.mundial = false; }
    return this;
  },
  entra(pontos) { return pontos > 0 && (this.lista.length < 8 || pontos > this.lista.at(-1).pontos); },
  guarda(nome, pontos) { const l = [...doAparelho(), { name: nome, score: pontos, playerId: eu }].sort((a, b) => b.score - a.score).slice(0, 8); localStorage.setItem(GUARDADOS, JSON.stringify(l)); },
  // Devolve 'enviado' ou 'pendente'. Pendente: a biblioteca do banco ainda tenta enviar enquanto o jogo estiver aberto; `depois` avisa quando conseguir
  async envia(nome, pontos, depois) {
    const envio = (await banco()).upload(nome, pontos);
    try { await comPrazo(envio); return 'enviado'; }
    catch (e) { if (e.message !== 'prazo') throw e; envio.then(depois, () => {}); return 'pendente'; }
  },
  async presente() { return comPrazo((await banco()).checkGift(eu)); },
  async resgata(id) { return comPrazo((await banco()).claimGift(id)); },
};
