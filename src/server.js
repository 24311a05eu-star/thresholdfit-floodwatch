import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {handleApi, MAX_BODY} from './api.js';
const root=fileURLToPath(new URL('../',import.meta.url));
const assets={'/':'index.html','/index.html':'index.html','/styles.css':'styles.css','/app.js':'app.js','/sample.csv':'sample.csv'};
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.csv':'text/csv; charset=utf-8'};
function send(res,status,body,type='application/json; charset=utf-8') {
 res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
 res.end(body);
}
export function makeServer(){
 return createServer(async(req,res)=>{
  try {
   const path=new URL(req.url,'http://localhost').pathname;
   if(path.startsWith('/api/')){
    let payload=null;
    if(req.method==='POST'){
     let size=0;const chunks=[];
     for await(const chunk of req){
      size+=chunk.length;
      if(size>MAX_BODY){send(res,413,JSON.stringify({error:'Request too large.'}));return;}
      chunks.push(chunk);
     }
     try{payload=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{send(res,400,JSON.stringify({error:'Invalid JSON.'}));return;}
    }
    let benchmarks=null;
    if(path==='/api/benchmarks')try{benchmarks=JSON.parse(await readFile(join(root,'benchmarks/results.json'),'utf8'));}catch{}
    const result=handleApi(req.method,path,payload,benchmarks);
    send(res,result.status,JSON.stringify(result.body));return;
   }
   if(req.method!=='GET'||!assets[path]){send(res,404,JSON.stringify({error:'Not found.'}));return;}
   const file=assets[path]; const ext=file.slice(file.lastIndexOf('.'));
   send(res,200,await readFile(join(root,'public',file)),types[ext]);
  }catch(e){console.error(e.message);if(!res.headersSent)send(res,500,JSON.stringify({error:'Internal server error.'}));else res.end();}
 });
}
if(process.argv[1] && fileURLToPath(import.meta.url)===process.argv[1]){
 const port=Number(process.env.PORT||3000);
 makeServer().listen(port,'0.0.0.0',()=>console.log('ThresholdFit running at http://localhost:'+port));
}
