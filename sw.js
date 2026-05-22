// sw.js
const CACHE_NAME = 'crono-analise-v2-v1';
const ASSETS = [
  './',
  './index.html',
  './styles/main.css',
  './src/main.js',
  './src/core/db.js',
  './src/core/state.js',
  './src/utils/formatters.js',
  './src/utils/math.js',
  './src/sensors/light-trigger.js',
  './manifest.json'
];

// Instalação do Service Worker e armazenamento dos arquivos em Cache
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS);
    })
  );
  self.skipWaiting();
});

// Limpeza de caches antigos durante a ativação
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// Estratégia Network First, Falling Back to Cache (Garante atualizações quando há rede)
self.addEventListener('fetch', (event) => {
  // Ignora requisições que não sejam do tipo GET (como esquemas de vídeo ou extensões)
  if (event.request.method !== 'GET' || !event.request.url.startsWith(self.location.origin)) {
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        // Se a resposta for válida, clona e guarda no cache
        if (response.status === 200) {
          const responseClone = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseClone);
          });
        }
        return response;
      })
      .catch(() => {
        // Se a rede falhar, busca imediatamente no cache interno
        return caches.match(event.request).then((cachedResponse) => {
          if (cachedResponse) {
            return cachedResponse;
          }
          // Caso não ache nada (página não mapeada), retorna erro amigável
          return new Response('Conteúdo indisponível em modo offline.', {
            status: 503,
            statusText: 'Service Unavailable',
            headers: new Headers({ 'Content-Type': 'text/plain; charset=utf-8' })
          });
        });
      })
  );
});