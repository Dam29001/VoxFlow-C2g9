// VoxFlow : service worker minimal (installation de l'app et partage Android). Aucun cache : toujours la dernière version.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',()=>{});
