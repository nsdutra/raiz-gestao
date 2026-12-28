// VERSÃO: v1.0.0 (27/12/2026)
// Só permite instalar. Não guarda telas nem dados: o console sempre abre a versão do ar.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
