// Egyszer letölt mindent, utána a gyorsítótárból fut. Frissítéskor csak a változott fájlokat tölti le.
const CACHE='cimke-a71ec5cd18';
const HASHES={'index.html': '7db15f951223ef7e', 'paddle.js': 'f46df9faf81c6c47', 'zxing.js': '456a27a109cfc601', 'ortlib.js': 'e7237afc71a64d8d', 'zxing.wasm': '98354cd653ca45dd', 'ort.wasm.1': '95aef352f1196749', 'ort.wasm.2': '5231b24299d01c66', 'ort.wasm.3': '079abd591c77c0f8', 'det.onnx.1': 'd9ca99b24a0ca8d8', 'det.onnx.2': '9627e04b77e048c5', 'rec.onnx.1': '28b908681984a466', 'rec.onnx.2': '19f42be18b435cb3', 'rec.onnx.3': '9db2edd4d88efdbd', 'rec.onnx.4': '82d1157b916dd60f', 'dict.json': 'e6948b0b16c8d2c1', 'manifest.webmanifest': '572f1b9ad9e593c4', 'icon.png': '938739cda6ca62f8', './': '7db15f951223ef7e'};
const DEMO='demo-lista.csv'; // nem kötelező fájl: neten frissül, offline a mentett változat
const hash=async res=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',await res.arrayBuffer()))].map(x=>x.toString(16).padStart(2,'0')).join('').slice(0,16);
async function install(){
  const c=await caches.open(CACHE);
  try{
    for(const f of Object.keys(HASHES)){
      let res=await caches.match(f); // a régi változat mentett fájlja
      if(!res||await hash(res.clone())!==HASHES[f]){
        res=await fetch(f,{cache:'reload'});
        // félig feltöltött vagy még régi fájl: inkább marad a régi verzió
        if(!res.ok||await hash(res.clone())!==HASHES[f])throw new Error(f);
      }
      await c.put(f,res);
    }
  }catch(err){await caches.delete(CACHE);throw err}
  await c.add(new Request(DEMO,{cache:'reload'})).catch(()=>{});
  await self.skipWaiting();
}
self.addEventListener('install',e=>e.waitUntil(install()));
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
