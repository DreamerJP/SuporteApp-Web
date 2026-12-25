# SuporteApp Web

Textos prontos para o atendimento de suporte técnico. Um clique copia o texto, e colar o IP do cliente abre o equipamento dele em todas as portas configuradas.

**Abrir:** https://dreamerjp.github.io/SuporteApp-Web/

## O que faz

- Textos organizados em categorias, criados e editados pela própria tela.
- Abertura do equipamento do cliente pelo IP, em HTTP, HTTPS e nas portas extras definidas nas configurações (por exemplo 8080 e 8081).
- Modo compacto, pelo botão "Modo Compacto" no topo: uma janela pequena que fica no canto da tela durante o atendimento e volta sempre na mesma posição e tamanho.
- Lista de textos carregada de um endereço, para a equipe inteira usar a mesma.
- Cópia de segurança completa em um arquivo só.
- Instala como aplicativo no Windows e no Android e funciona sem internet depois da primeira visita.

Os textos e configurações ficam só no navegador de quem usa.

## Instalar como aplicativo

1. Abrir o link no Chrome ou no Edge.
2. Clicar nos três pontinhos do menu do navegador.
3. Ir em **Salvar e compartilhar** > **Instalar página como aplicativo**.

O app abre em janela própria, sem a barra do navegador, e ganha atalho na área de trabalho.

## Jogo escondido

O código do Cosmic Snake fica em `assets/SnakeAssets/Codigo`. O navegador só lê o `jogo.js`, gerado a partir dele. Depois de editar, rodar (precisa do Node.js):

```
node assets/SnakeAssets/Codigo/gerar.mjs
```

Na primeira vez, as ferramentas são baixadas para `.cache/jogo`, que pode ser apagada: three.js 0.188.0 e esbuild 0.28.2, do npm.

A música e os sons são compostos por `node assets/SnakeAssets/Codigo/audio.mjs` (precisa também do ffmpeg). Ao mudar qualquer arquivo do jogo, subir a versão no `manifest.json` e a data na primeira linha do `sw.js`, senão quem já visitou continua com o jogo antigo.

Origem: planetas, cobras, asteroides, música e sons são gerados pelo próprio código. As letras Jost e Russo One usam a licença OFL, em `assets/SnakeAssets/Letras`. O three.js usa a licença MIT.

## Extensão do Chrome

Existe uma versão em extensão, com automações próprias de um provedor, em repositório privado. A cópia de segurança de um abre no outro.

Continuação do [SuporteApp](https://github.com/DreamerJP/SuporteApp), versão desktop em Python.
