import { CASAS } from './cena.js';

// Regras do jogo, sem desenho. `avisos` recebe o que acontece em cada passo.
export const PASSO = 105, PLANETAS = 3, TURBO = 5000, ESCUDO = 10000, VIDA_EFEITO = 8000;
export const EFEITOS = ['turbo', 'escudo', 'pontos'];
const DIREITA = { x: 1, y: 0 };
const mesma = (a, b) => a.x === b.x && a.y === b.y;
export const passoEntre = (a, b) => { let x = b.x - a.x, y = b.y - a.y; if (x > 1) x -= CASAS; else if (x < -1) x += CASAS; if (y > 1) y -= CASAS; else if (y < -1) y += CASAS; return { x, y }; };

export const jogo = {
  avisos: {}, hora: 0, solto: false, jogando: false, pausado: false, acabou: false, corpo: [], historia: [], planetas: [], efeitos: [], pontos: 0,

  comeca() {
    this.corpo = [10, 9, 8].map(x => ({ x, y: 10 }));
    this.historia = Array.from({ length: 8 }, (_, i) => ({ x: 10 - i, y: 10 }));
    this.antes = 3; this.direcao = DIREITA; this.fila = []; this.planetas = []; this.efeitos = [];
    this.pontos = this.comidos = this.tempo = this.fracao = 0; this.turbo = this.escudo = 0;
    this.jogando = true; this.pausado = this.acabou = false; this.hora = performance.now();
    for (let i = 0; i < PLANETAS; i++) this.criaPlaneta();
  },
  // Quadros e comandos trazem a própria hora: o resultado é o mesmo em qualquer taxa de quadros
  ate(agora) { const dt = Math.min(agora - this.hora, 200); if (dt <= 0) return; this.hora = agora; if (this.solto) this.avanca(dt); },
  vira(d, agora = 0) {
    this.ate(agora);
    const ultima = this.fila.at(-1) || this.direcao;
    if (d.x && ultima.x || d.y && ultima.y) return;
    if (this.fila.length < 2) this.fila.push(d);
  },
  casaLivre(cabeca) {
    const ocupadas = new Set([...this.corpo, ...this.planetas, ...this.efeitos, ...cabeca ? [cabeca] : []].map(c => c.y * CASAS + c.x)), livres = [];
    for (let i = 0; i < CASAS * CASAS; i++) if (!ocupadas.has(i)) livres.push(i);
    if (!livres.length) return null;
    const i = livres[Math.floor(Math.random() * livres.length)];
    return { x: i % CASAS, y: Math.floor(i / CASAS) };
  },
  criaPlaneta(cabeca) { const c = this.casaLivre(cabeca); if (c) this.planetas.push({ ...c, tipo: Math.floor(Math.random() * 7) }); },
  criaEfeito(cabeca) { if (Math.random() > .10) return; const c = this.casaLivre(cabeca); if (c) this.efeitos.push({ ...c, tipo: EFEITOS[Math.floor(Math.random() * 3)], resta: VIDA_EFEITO }); },

  avanca(dt) {
    if (!this.jogando || this.pausado) return;
    // O tempo é cortado no instante de cada passo e no fim do turbo, onde a velocidade muda
    while (dt > 0 && this.jogando) {
      const intervalo = this.turbo > 0 ? PASSO / 2 : PASSO, falta = (1 - this.fracao) * intervalo, d = Math.min(dt, falta, this.turbo || Infinity);
      dt -= d; this.tempo += d; this.turbo = Math.max(0, this.turbo - d); this.escudo = Math.max(0, this.escudo - d);
      for (const e of this.efeitos) e.resta -= d;
      if (this.efeitos.some(e => e.resta <= 0)) this.efeitos = this.efeitos.filter(e => e.resta > 0);
      if (d === falta) { this.fracao = 0; this.anda(); } else this.fracao += d / intervalo;
    }
  },
  anda() {
    const { corpo } = this;
    if (this.fila.length) this.direcao = this.fila.shift();
    const cabeca = { x: (corpo[0].x + this.direcao.x + CASAS) % CASAS, y: (corpo[0].y + this.direcao.y + CASAS) % CASAS };
    const p = this.planetas.findIndex(c => mesma(c, cabeca)), comeu = p !== -1;
    // Sem comer, o rabo sai da casa neste mesmo passo
    if (this.escudo <= 0 && corpo.some((c, i) => mesma(c, cabeca) && (comeu || i < corpo.length - 1))) return this.termina(false);
    if (comeu) {
      this.pontos += 100 + corpo.length * 2; this.comidos++;
      const [planeta] = this.planetas.splice(p, 1);
      this.avisos.comeu?.(planeta); this.criaPlaneta(cabeca); this.criaEfeito(cabeca);
    }
    const e = this.efeitos.findIndex(c => mesma(c, cabeca));
    if (e !== -1) {
      const [efeito] = this.efeitos.splice(e, 1);
      if (efeito.tipo === 'turbo') this.turbo = TURBO; else if (efeito.tipo === 'escudo') this.escudo = ESCUDO; else this.pontos += 500;
      this.avisos.pegou?.(efeito);
    }
    this.antes = corpo.length;
    corpo.unshift(cabeca); const saiu = comeu ? null : corpo.pop();
    this.historia.unshift(cabeca); this.historia.length = Math.min(this.historia.length, corpo.length + 5);
    this.avisos.andou?.(saiu);
    if (corpo.length >= CASAS * CASAS) return this.termina(true);
    // Com o tabuleiro quase cheio pode não haver casa livre na hora de comer: o planeta que faltou entra quando uma abrir
    if (this.planetas.length < PLANETAS) this.criaPlaneta();
  },
  termina(venceu) { this.jogando = false; this.acabou = true; this.avisos.acabou?.(venceu); },
};
