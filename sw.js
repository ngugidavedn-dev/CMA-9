const CACHE="cma-admin-v2";
const ASSETS=["/","/index.html","/manifest.json"];
const TIMEOUT_MS=4000;

self.addEventListener("install",e=>{
  e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS).catch(()=>{})));
  self.skipWaiting();
});

self.addEventListener("activate",e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))));
  self.clients.claim();
});

function timeout(ms){
  return new Promise((_,reject)=>setTimeout(()=>reject(new Error("network-timeout")),ms));
}

self.addEventListener("fetch",e=>{
  if(e.request.method!=="GET")return;

  // Network first, but race against a timeout so a slow/hanging connection
  // falls back to cache quickly instead of leaving the app stuck on the
  // native splash screen.
  e.respondWith(
    Promise.race([fetch(e.request),timeout(TIMEOUT_MS)])
      .then(r=>{
        if(r&&r.status===200){
          var rc=r.clone();
          caches.open(CACHE).then(c=>c.put(e.request,rc));
        }
        return r;
      })
      .catch(()=>
        caches.match(e.request).then(cached=>{
          if(cached)return cached;
          // No cache for this exact request — last resort, try the network
          // without a timeout in case it was just briefly slow.
          return fetch(e.request).catch(()=>caches.match("/index.html"));
        })
      )
  );
});
