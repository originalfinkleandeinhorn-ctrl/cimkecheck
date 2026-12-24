// Egyszer letölt mindent, utána a gyorsítótárból fut.
const CACHE='cimke-ef6c14487f';
const FILES=['./', 'index.html', 'paddle.js', 'zxing.js', 'ortlib.js', 'zxing.wasm', 'ort.wasm.1', 'ort.wasm.2', 'ort.wasm.3', 'det.onnx.1', 'det.onnx.2', 'rec.onnx.1', 'rec.onnx.2', 'rec.onnx.3', 'rec.onnx.4', 'dict.json', 'manifest.webmanifest', 'icon.png'];
const DEMO='demo-lista.csv'; // nem kötelező fájl: neten frissül, offline a mentett változat
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'}))).then(()=>c.add(new Request(DEMO,{cache:'reload'})).catch(()=>{}))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('cimke-')&&n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
async function demoList(req){
  const c=await caches.open(CACHE);
  try{
    const r=await fetch(req.url,{cache:'no-cache'});
    if(r.ok)await c.put(DEMO,r.clone());else if(r.status===404)await c.delete(DEMO);
    return r;
  }catch(err){const hit=await c.match(DEMO);if(hit)return hit;throw err}
}
self.addEventListener('fetch',e=>{if(e.request.method==='GET'&&new URL(e.request.url).pathname.endsWith('/'+DEMO))e.respondWith(demoList(e.request));else if(e.request.method==='GET')e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});
