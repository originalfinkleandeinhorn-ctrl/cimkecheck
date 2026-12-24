// Egyszer letölt mindent, utána a gyorsítótárból fut.
const CACHE='cimke-d654f42c6e';
const FILES=['./', 'index.html', 'paddle.js', 'zxing.js', 'ortlib.js', 'zxing.wasm', 'ort.wasm.1', 'ort.wasm.2', 'ort.wasm.3', 'det.onnx.1', 'det.onnx.2', 'rec.onnx.1', 'rec.onnx.2', 'rec.onnx.3', 'rec.onnx.4', 'dict.json', 'manifest.webmanifest', 'icon.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('cimke-')&&n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method==='GET')e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});
