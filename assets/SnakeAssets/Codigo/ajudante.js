// Roda fora da linha da tela, embutido no jogo.js pelo gerar.mjs
import { PINTURA } from './pintura.js';

const blocos = (v, l = []) => { if (ArrayBuffer.isView(v)) l.push(v.buffer); else if (v && typeof v === 'object') Object.values(v).forEach(x => blocos(x, l)); return l; };
onmessage = ({ data: { tipo, i, dados } }) => { const r = PINTURA[tipo](i, dados); postMessage(r, blocos(r)); };
