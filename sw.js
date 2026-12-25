// SuporteApp Web - Service Worker (Atualizado em: 2026-12-25 14:37:01)
// A versão é gerenciada no manifest.json
let CACHE_NAME = "suporteapp-cache"; // fallback genérico
let APP_VERSION = "dev"; // fallback genérico

// Carrega a versão do manifest.json
async function loadVersion() {
  try {
    const manifestResponse = await fetch("./manifest.json");
    const manifest = await manifestResponse.json();
    APP_VERSION = manifest.version || APP_VERSION;
    CACHE_NAME = `suporteapp-v${APP_VERSION}`;
    console.log(`[SW] Versão carregada: ${APP_VERSION}`);
  } catch (err) {
    console.warn("[SW] Falha ao carregar versão do manifest, usando fallback:", err);
  }
}

const urlsToCache = [
  "./",
  "./index.html",
  "./manifest.json",
  "./assets/SuporteApp-Assets/favicon.ico",
  "./assets/SuporteApp-Assets/favicon-192.png",
  "./assets/SuporteApp-Assets/favicon-512.png",
  "./assets/SuporteApp-Assets/ScreenShots1.png",
  "./assets/SuporteApp-Assets/ScreenShots2.png",
  "./assets/SuporteApp-Assets/ScreenShotsDesktop.png",
  "./texts.json",
  "./snake.html",
  "./assets/SnakeAssets/snake.css",
  "./assets/SnakeAssets/jogo.js",
  "./assets/SnakeAssets/fechar.webp",
  "./assets/SnakeAssets/Letras/jost.woff2",
  "./assets/SnakeAssets/Letras/russo.woff2",
  "./assets/SnakeAssets/Audio/abriu.mp3",
  "./assets/SnakeAssets/Audio/chegada.mp3",
  "./assets/SnakeAssets/Audio/comeu.mp3",
  "./assets/SnakeAssets/Audio/escolha.mp3",
  "./assets/SnakeAssets/Audio/escudo.mp3",
  "./assets/SnakeAssets/Audio/fim.mp3",
  "./assets/SnakeAssets/Audio/inicio.mp3",
  "./assets/SnakeAssets/Audio/musica.mp3",
  "./assets/SnakeAssets/Audio/pontos.mp3",
  "./assets/SnakeAssets/Audio/racha.mp3",
  "./assets/SnakeAssets/Audio/turbo.mp3",
  "./assets/SnakeAssets/Audio/vitoria.mp3",
];

// Instalação - Cacheia os recursos essenciais
self.addEventListener("install", (event) => {
  event.waitUntil(
    loadVersion().then(() => 
      caches.open(CACHE_NAME).then(async (cache) => {
        console.log("[SW] Iniciando cache de recursos...");
        for (const url of urlsToCache) {
          try {
            await cache.add(new Request(url, { cache: "reload" }));
          } catch (err) {
            console.warn(`[SW] Falha ao cachear: ${url} - O arquivo pode estar faltando.`, err);
          }
        }
      })
    ).then(() => self.skipWaiting())
  );
});

// Ativação - Limpa caches antigos e assume controle imediato
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => {
            if (cacheName !== CACHE_NAME) {
              return caches.delete(cacheName);
            }
          }),
        );
      })
      .then(() => self.clients.claim()),
  );
});

// Evento Fetch Único - Gerencia cache e atalhos PWA
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  // Ignorar requisições de esquemas não suportados (ex: chrome-extension)
  if (!url.protocol.startsWith("http")) return;

  // 1. Tratamento Especial para o modo compacto (Shortcuts)
  if (
    event.request.mode === "navigate" &&
    url.searchParams.get("mode") === "popup"
  ) {
    event.respondWith(
      (async () => {
        // Tenta encontrar uma janela já aberta com esse modo
        const allClients = await self.clients.matchAll({
          type: "window",
          includeUncontrolled: true,
        });

        for (const client of allClients) {
          const clientUrl = new URL(client.url);
          if (clientUrl.searchParams.get("mode") === "popup") {
            client.focus();
            return new Response("", { status: 204 });
          }
        }

        // Se não houver, serve o index.html do cache (ignorando os parâmetros da URL)
        const cacheResponse = await caches.match("index.html", { ignoreSearch: true });
        return cacheResponse || fetch(event.request);
      })(),
    );
    return;
  }

  // 2. Fluxo Normal de Cache (GET requests)
  if (event.request.method !== "GET") return;

  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((response) => {
      if (response) {
        return response;
      }

      return fetch(event.request)
        .then((networkResponse) => {
          if (
            !networkResponse ||
            networkResponse.status !== 200 ||
            networkResponse.type !== "basic"
          ) {
            return networkResponse;
          }

          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });

          return networkResponse;
        })
        .catch(() => {
          if (event.request.mode === "navigate") {
            return caches.match("index.html", { ignoreSearch: true });
          }
        });
    }),
  );
});
