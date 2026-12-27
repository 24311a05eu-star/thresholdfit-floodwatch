// One-file Worker adapter: generated from the exact same engine, API and frontend as Node.
import {mkdir,readFile,writeFile,cp} from 'node:fs/promises';
const texts=await Promise.all(['index.html','styles.css','app.js','sample.csv'].map(f=>readFile('public/'+f,'utf8')));
const assets=Object.fromEntries(['/','/styles.css','/app.js','/sample.csv'].map((name,i)=>[name,{content:texts[i],type:['text/html','text/css','text/javascript','text/csv'][i]+'; charset=utf-8'}]));
assets['/index.html']=assets['/'];
const engine=await readFile('src/engine.js','utf8');
const api=(await readFile('src/api.js','utf8')).replace(/^import[^\n]*\n/,'');
const benchmark=JSON.parse(await readFile('benchmarks/results.json','utf8'));
const worker=`
const ASSETS=${JSON.stringify(assets)};
const BENCHMARK=${JSON.stringify(benchmark)};
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
export default {
 async fetch(request){
  const path=new URL(request.url).pathname;
  try{
   if(path.startsWith('/api/')){
    let body=null;
    if(request.method==='POST'){
     if(Number(request.headers.get('content-length')||0)>MAX_BODY)return json({error:'Request too large.'},413);
     const reader=request.body?.getReader();let size=0;const chunks=[];
     if(reader){while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_BODY){await reader.cancel();return json({error:'Request too large.'},413);}chunks.push(value);}}
     const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
     try{body=JSON.parse(new TextDecoder().decode(bytes));}catch{return json({error:'Invalid JSON.'},400);}
    }
    const result=handleApi(request.method,path,body,BENCHMARK);return json(result.body,result.status);
   }
   if(request.method==='GET'&&Object.hasOwn(ASSETS,path))return new Response(ASSETS[path].content,{headers:{'content-type':ASSETS[path].type,'cache-control':'no-store','x-content-type-options':'nosniff'}});
   return json({error:'Not found.'},404);
  }catch(e){return json({error:'Internal server error.'},500);}
 }
};
`;
await mkdir('dist/server',{recursive:true});
await mkdir('dist/.openai',{recursive:true});
await writeFile('dist/server/index.js',engine+'\n'+api+'\n'+worker);
await cp('.openai/hosting.json','dist/.openai/hosting.json');
