// Gera assets/SnakeAssets/jogo.js. Uso: node assets/SnakeAssets/Codigo/gerar.mjs
// Com `teste` no fim, gera .cache/jogo/jogo-teste.js, que deixa a partida acessível a quem testa
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const teste = process.argv[2] === 'teste', VERSOES = { three: '0.188.0', esbuild: '0.28.2' };
const fonte = dirname(fileURLToPath(import.meta.url)), ferramentas = process.env.FERRAMENTAS || join(fonte, '../../../.cache/jogo'), modulos = join(ferramentas, 'node_modules');
if (!existsSync(modulos)) {
  mkdirSync(ferramentas, { recursive: true });
  writeFileSync(join(ferramentas, 'package.json'), '{ "private": true }');
  execSync(`npm install ${Object.entries(VERSOES).map(v => v.join('@')).join(' ')}`, { cwd: ferramentas, stdio: 'inherit' });
}
const { build } = await import(pathToFileURL(join(modulos, 'esbuild/lib/main.js')));
const comum = { nodePaths: [modulos], bundle: true, minify: true, target: 'es2022' };
const ajudante = await build({ ...comum, entryPoints: [join(fonte, 'ajudante.js')], write: false, format: 'iife' });
await build({ ...comum, entryPoints: [join(fonte, 'principal.js')], outfile: teste ? join(ferramentas, 'jogo-teste.js') : join(fonte, '../jogo.js'), define: { TESTE: String(teste), AJUDANTE: JSON.stringify(ajudante.outputFiles[0].text) }, format: 'esm', legalComments: 'eof', logLevel: 'info' });
