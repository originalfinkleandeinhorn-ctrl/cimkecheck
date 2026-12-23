// Szövegfelismerés: PaddleOCR PP-OCRv6 (Apache-2.0), ONNX Runtime Web (MIT). Minden a telefonon fut.
let engine=null;
const PARTS={'ort.wasm': 3, 'det.onnx': 2, 'rec.onnx': 4};
async function load(url){const res=await fetch(url);if(!res.ok)throw new Error(url);return new Uint8Array(await res.arrayBuffer())}
async function asset(name){
  if(!PARTS[name])return load(name);
  const parts=[];for(let i=1;i<=PARTS[name];i++)parts.push(await load(name+'.'+i));
  const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let at=0;
  for(const p of parts){out.set(p,at);at+=p.length}
  return out;
}
function loadEngine(){
  if(!engine)engine=(async()=>{
    ort.env.wasm.numThreads=1;ort.env.logLevel='fatal';ort.env.wasm.wasmBinary=(await asset('ort.wasm')).buffer;
    const opt={executionProviders:['wasm'],logSeverityLevel:4};
    const det=await ort.InferenceSession.create(await asset('det.onnx'),opt);
    const rec=await ort.InferenceSession.create(await asset('rec.onnx'),opt);
    const dict=JSON.parse(new TextDecoder().decode(await asset('dict.json')));
    return {det,rec,dict};
  })();
  engine.catch(()=>{engine=null});
  return engine;
}
// Vászon részlete -> [1,3,h,w] tömb, BGR, -1..1; a jobb oldali üres rész 0.
function tensor(src,sx,sy,sw,sh,w,h,fullW){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';g.drawImage(src,sx,sy,sw,sh,0,0,w,h);
  const p=g.getImageData(0,0,w,h).data,out=new Float32Array(3*h*fullW);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;for(let k=0;k<3;k++)out[k*h*fullW+y*fullW+x]=p[i+2-k]/127.5-1}
  return new ort.Tensor('float32',out,[1,3,h,fullW]);
}
async function findBoxes(det,canvas){
  const k=1280/Math.max(canvas.width,canvas.height);
  const w=Math.max(32,Math.round(canvas.width*k/32)*32),h=Math.max(32,Math.round(canvas.height*k/32)*32);
  const res=await det.run({[det.inputNames[0]]:tensor(canvas,0,0,canvas.width,canvas.height,w,h,w)});
  const prob=res[det.outputNames[0]].data,mask=new Uint8Array(w*h),boxes=[];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(prob[y*w+x]>.3){
    mask[y*w+x]=1;if(x+1<w)mask[y*w+x+1]=1;if(y+1<h){mask[(y+1)*w+x]=1;if(x+1<w)mask[(y+1)*w+x+1]=1}
  }
  const stack=[];
  for(let s=0;s<mask.length;s++){
    if(mask[s]!==1)continue;
    mask[s]=2;stack.push(s);let x0=w,x1=0,y0=h,y1=0,sum=0,n=0;
    while(stack.length){
      const i=stack.pop(),x=i%w,y=(i-x)/w;
      if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;sum+=prob[i];n++;
      for(const j of [x>0?i-1:-1,x<w-1?i+1:-1,i-w,i+w])if(j>=0&&j<mask.length&&mask[j]===1){mask[j]=2;stack.push(j)}
    }
    const bw=x1-x0+1,bh=y1-y0+1;
    if(bw<5||bh<5||sum/n<.5)continue;
    const d=bw*bh*1.6/(2*(bw+bh)),sx=canvas.width/w,sy=canvas.height/h;
    boxes.push({left:Math.max(0,(x0-d)*sx),top:Math.max(0,(y0-d)*sy),right:Math.min(canvas.width,(x1+1+d)*sx),bottom:Math.min(canvas.height,(y1+1+d)*sy)});
  }
  return boxes.sort((a,b)=>a.top-b.top||a.left-b.left);
}
async function readLine(rec,dict,canvas,r){
  const sw=r.right-r.left,sh=r.bottom-r.top,w=Math.max(16,Math.ceil(48*sw/sh));
  const res=await rec.run({[rec.inputNames[0]]:tensor(canvas,r.left,r.top,sw,sh,w,48,Math.max(320,w))});
  const t=res[rec.outputNames[0]],[,steps,n]=t.dims,p=t.data;
  let text='',last=0,score=0,count=0;
  for(let s=0;s<steps;s++){
    let best=0,v=p[s*n];
    for(let c=1;c<n;c++)if(p[s*n+c]>v){v=p[s*n+c];best=c}
    if(best&&best!==last){text+=dict[best];score+=v;count++}
    last=best;
  }
  return {text:text.normalize('NFKC'),score:count?score/count:0};
}
async function readText(canvas){
  const {det,rec,dict}=await loadEngine(),words=[];
  for(const r of await findBoxes(det,canvas)){
    const ratio=(r.right-r.left)/(r.bottom-r.top);
    // a hosszú mondatok és az álló feliratok nem tartalmaznak keresett adatot
    if(ratio>14||ratio<.8)continue;
    const line=await readLine(rec,dict,canvas,r);
    if(line.score>=.5)words.push({text:line.text,rect:r});
    await new Promise(f=>setTimeout(f));
  }
  canvas.words=words;return words.map(w=>w.text).join('\n');
}
