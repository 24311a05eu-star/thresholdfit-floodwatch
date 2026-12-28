const $=id=>document.getElementById(id);
const fmt=n=>n==null?'—':n.toLocaleString('en-IN',{maximumFractionDigits:2});
const ms=n=>n==null?'—':n<.01?n.toFixed(5):n.toFixed(2);
const num=n=>Number.isFinite(n)?n.toLocaleString('en-IN',{maximumFractionDigits:2}):'—';
let last=null, bench=null, chosenCase='1%', busy=false;
function parsePositions(text){
 const clean=text.replace(/^\uFEFF/,'').trim().replace(/^position(?:s)?(?:\r?\n|,|;)/i,'');
 if(!clean.trim())throw new Error('Enter candidate positions.');
 const parts=clean.trim().split(/[\s,;]+/);
 if(parts.some(p=>!/^\d+$/.test(p)))throw new Error('Use whole non-negative numbers separated by commas or new lines.');
 return parts.map(Number);
}
function count(){try{$('count').textContent=fmt(parsePositions($('positions').value).length)+' candidate sites';}catch{$('count').textContent='Invalid format';}}
$('positions').addEventListener('input',count);
$('upload').addEventListener('change',async e=>{
 const file=e.target.files[0];if(!file)return;
 try{
  if(file.size>2_000_000)throw new Error('File is too large (maximum 2 MB).');
  const positions=parsePositions(await file.text());
  if(positions.length>50000)throw new Error('Maximum 50,000 sites.');
  $('positions').value=positions.join(', ');count();$('error').textContent='';
 }catch(err){$('error').textContent=err.message;}finally{e.target.value='';}
});
$('reset').addEventListener('click',()=>{$('positions').value='0, 2, 5, 9, 14, 20';$('sensorCount').value=3;$('unit').value='km';count();run();});
$('plannerForm').addEventListener('submit',e=>{e.preventDefault();run();});
async function request(path,body){
 const res=await fetch(path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});
 const data=await res.json();if(!res.ok)throw new Error(data.error||'Request failed.');return data;
}
async function run(){
 if(busy)return;
 $('error').textContent='';
 try{
  const positions=parsePositions($('positions').value),k=Number($('sensorCount').value),unit=$('unit').value;
  if(positions.length>50000)throw new Error('Maximum 50,000 sites.');
  busy=true;$('run').disabled=true;$('run').textContent='Calculating…';
  const data=await request('/api/compare',{positions,k});
  last={data,positions:[...positions].sort((a,b)=>a-b),unit};
  render(last);
 }catch(e){$('error').textContent=e.message; if(last)$('error').textContent+=' Previous successful result remains displayed.';}
 finally{busy=false;$('run').disabled=false;$('run').textContent='Optimise placement';}
}
function render({data,positions,unit}){
 const b=data.binary,l=data.linear,ok=b.status==='OPTIMAL';
 $('spacing').textContent=ok?fmt(b.answer)+' '+unit:'—';
 $('selectedCount').textContent=ok?fmt(b.selected.length):'—';
 $('candidateSummary').textContent='of '+fmt(positions.length)+' candidate sites';
 $('checks').textContent=fmt(b.calls);
 $('resultStatus').textContent=ok?'Optimal':'Infeasible';$('resultStatus').className='pill '+(ok?'success':'fail');
 $('spanLabel').textContent='Corridor span: '+fmt(data.span)+' '+unit;
 $('export').disabled=!ok;
 const sites=$('sites');sites.replaceChildren();
 if(!ok){sites.textContent='No placement exists within the search bounds.';}
 else{
  const shown=b.selected.slice(0,100);
  for(let i=0;i<shown.length;i++){
   if(i>0){const gap=document.createElement('span');gap.className='gap';gap.textContent='+'+fmt(b.gaps[i-1])+' '+unit;sites.append(gap);}
   const item=document.createElement('div');item.className='site';const tag=document.createElement('b');tag.textContent='S'+(i+1);item.append(tag,document.createTextNode(fmt(shown[i])+' '+unit));sites.append(item);
  }
  if(b.selected.length>100){const tag=document.createElement('p');tag.textContent='Showing 100 of '+fmt(b.selected.length)+' sites. Export to view all.';sites.append(tag);}
 }
 const comp=$('compare');comp.replaceChildren();
 const max=Math.max(l.calls,b.calls,1);
 for(const s of [l,b]){
  const row=document.createElement('div');row.className='compare-row';
  const head=document.createElement('strong');head.textContent=s.method==='linear'?'Linear probing':'Binary search';
  const status=document.createElement('span');status.textContent=fmt(s.calls)+' calls · '+ms(s.elapsedMs)+' ms'+(s.status==='CAPPED'?' (capped)':'');
  const barBg=document.createElement('div');barBg.className='bar-bg';const bar=document.createElement('div');bar.className='bar '+s.method;bar.style.width=Math.max(1,s.calls/max*100)+'%';barBg.append(bar);
  row.append(head,status,barBg);comp.append(row);
 }
 $('comparisonNote').textContent=l.status==='CAPPED'?'Linear probing reached its '+fmt(data.linearCap)+'-check cap; no full runtime or speedup is claimed. Binary search completed.':data.agreement?'Both methods found the same optimum. Live time can vary with load and timer resolution.':'No optimum exists in the search range.';
 const trace=$('trace');trace.replaceChildren();
 for(const t of b.trace){
  const tr=document.createElement('tr');
  for(const val of [t.lo,t.mid,t.hi]){let td=document.createElement('td');td.textContent=fmt(val);tr.append(td);}
  let td=document.createElement('td');td.textContent=t.feasible?'YES':'NO';td.className=t.feasible?'good':'bad';tr.append(td);trace.append(tr);
 }
 drawRiver();
 resetAlgorithmReplay();
}
function setupCanvas(canvas){
 const rect=canvas.getBoundingClientRect(),w=rect.width,h=rect.height;
 if(!w||!h)return null;
 const ratio=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
 const ctx=canvas.getContext('2d');ctx.scale(ratio,ratio);return {ctx,w,h};
}
function drawRiver(){
 const canvas=$('river'),c=setupCanvas(canvas);if(!c)return;
 const {ctx,w,h}=c;
 ctx.clearRect(0,0,w,h);
 if(!last){ctx.font='14px system-ui';ctx.fillStyle='#66797b';ctx.textAlign='center';ctx.fillText('Run an optimisation to visualise your corridor',w/2,h/2);return;}
 const {data,positions,unit}=last,selected=data.binary.selected;
 const min=positions[0],max=positions.at(-1),span=max-min||1,x=p=>28+(p-min)/span*(w-56),y=p=>h*.5+Math.sin((p-min)/span*3*Math.PI)*10;
 ctx.beginPath();for(let i=0;i<=150;i++){const p=min+span*i/150; if(i===0)ctx.moveTo(x(p),y(p));else ctx.lineTo(x(p),y(p));}
 ctx.strokeStyle='#d3e9e8';ctx.lineWidth=50;ctx.lineCap='round';ctx.stroke();ctx.strokeStyle='#82bdc0';ctx.lineWidth=2;ctx.setLineDash([7,7]);ctx.stroke();ctx.setLineDash([]);
 const selectedSet=new Set(selected),bins=new Set();
 for(const p of positions){if(selectedSet.has(p))continue;const px=Math.round(x(p));if(bins.has(px))continue;bins.add(px);ctx.beginPath();ctx.arc(x(p),y(p),positions.length>100?2:4,0,Math.PI*2);ctx.fillStyle='#91a9a9';ctx.fill();}
 const drawn=new Set();for(const p of selected){const px=Math.round(x(p));if(drawn.has(px))continue;drawn.add(px);ctx.beginPath();ctx.arc(x(p),y(p),selected.length>60?3:8,0,Math.PI*2);ctx.fillStyle='#087f76';ctx.fill();ctx.lineWidth=2;ctx.strokeStyle='#fff';ctx.stroke();}
 if(selected.length<=8){
  ctx.fillStyle='#175a51';ctx.font='bold 11px system-ui';ctx.textAlign='center';
  for(let i=0;i<selected.length;i++){const p=selected[i];ctx.fillText('S'+(i+1),x(p),y(p)-18);}
 }
 ctx.fillStyle='#637b7a';ctx.font='11px system-ui';ctx.textAlign='center';
 const tickCount=w<450?3:5;
 for(let i=0;i<tickCount;i++){const val=Math.round(min+span*i/(tickCount-1));ctx.fillText(fmt(val)+' '+unit,x(val),h-20);}
 ctx.textAlign='left';ctx.fillText('UPSTREAM',14,19);ctx.textAlign='right';ctx.fillText('DOWNSTREAM',w-14,19);
}
function download(name,text){
 const url=URL.createObjectURL(new Blob([text],{type:'text/csv'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
$('export').addEventListener('click',()=>{
 if(!last||last.data.binary.status!=='OPTIMAL')return;
 const {data,unit}=last,b=data.binary;
 download('thresholdfit-placement.csv','sensor,position,unit,gap_from_previous\n'+b.selected.map((v,i)=>[i+1,v,unit,i?b.gaps[i-1]:''].join(',')).join('\n')+'\n');
});
document.querySelectorAll('.nav').forEach(button=>button.addEventListener('click',()=>{
 const target=button.dataset.tab;
 document.querySelectorAll('.nav').forEach(b=>{b.classList.toggle('active',b===button);b.setAttribute('aria-selected',String(b===button));});
 $('planner').hidden=target!=='planner';$('benchmark').hidden=target!=='benchmark';$('map').hidden=target!=='map';
 if(target==='benchmark'){stopReplay();loadBench();}else if(target==='map'){stopReplay();renderMap();}else drawRiver();
}));
async function loadBench(){
 if(bench){drawCharts();return;}
 try{bench=await request('/api/benchmarks');renderBench();}catch(e){$('methodology').textContent=e.message;$('benchTable').textContent='Benchmark data could not be loaded.';}
}
function renderBench(){
 const tbody=$('benchTable');tbody.replaceChildren();
 for(const r of bench.rows){
  for(const m of ['linear','binary']){
   const s=r[m],tr=document.createElement('tr');
   for(const value of [r.case,fmt(r.rangeSize),m==='linear'?'Linear':'Binary',s.status==='CAPPED'?'Capped (0/5)':s.completedRuns+'/5 complete',fmt(s.calls),ms(s.elapsedMs),ms(s.p95CheckMs),num(s.solvesPerSecond)]){
    const td=document.createElement('td');td.textContent=value;tr.append(td);
   }
   tbody.append(tr);
  }
 }
 $('methodology').textContent=bench.methodology.notes;
 $('environment').textContent='Measured on '+bench.environment.node+' · '+bench.environment.cpu+' · '+bench.environment.platform+' · '+new Date(bench.generatedAt).toLocaleDateString();
 drawCharts();
}
document.querySelectorAll('.case').forEach(b=>b.addEventListener('click',()=>{chosenCase=b.dataset.case;document.querySelectorAll('.case').forEach(x=>x.classList.toggle('active',x===b));drawCharts();}));
function drawChart(id,metric){
 if(!bench)return;
 const c=setupCanvas($(id));if(!c)return;
 const {ctx,w,h}=c,rows=bench.rows.filter(r=>r.case===chosenCase),left=62,right=w-14,top=12,bottom=h-32;
 const vals=rows.flatMap(r=>[r.linear[metric],r.binary[metric]]).filter(v=>v>0);
 const lower=Math.floor(Math.log10(Math.min(...vals))),upper=Math.max(lower+1,Math.ceil(Math.log10(Math.max(...vals))));
 const xmin=Math.log10(rows[0].rangeSize),xmax=Math.log10(rows.at(-1).rangeSize);
 const xp=n=>left+(Math.log10(n)-xmin)/(xmax-xmin)*(right-left);
 const yp=n=>bottom-(Math.log10(Math.max(n,10**lower))-lower)/(upper-lower)*(bottom-top);
 ctx.font='11px system-ui';ctx.strokeStyle='#dbe5e1';ctx.fillStyle='#66797b';ctx.textAlign='right';
 for(let t=lower;t<=upper;t++){const v=10**t,y=yp(v);ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(right,y);ctx.stroke();ctx.fillText(v>=1?fmt(v):v.toFixed(-t),left-7,y+3);}
 ctx.textAlign='center';for(const r of rows){const x=xp(r.rangeSize);ctx.fillText(r.rangeSize===1e6?'1M':fmt(r.rangeSize),x,bottom+19);}
 for(const [m,color] of [['linear','#c56920'],['binary','#087f76']]){
  ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=2;
  ctx.beginPath();let first=true;
  for(const r of rows){if(r[m].status==='CAPPED')continue;const x=xp(r.rangeSize),y=yp(r[m][metric]);if(first){ctx.moveTo(x,y);first=false;}else ctx.lineTo(x,y);}
  ctx.stroke();
  for(const r of rows){const x=xp(r.rangeSize),y=yp(r[m][metric]);ctx.beginPath();
   if(r[m].status==='CAPPED'){ctx.moveTo(x-4,y-4);ctx.lineTo(x+4,y+4);ctx.moveTo(x+4,y-4);ctx.lineTo(x-4,y+4);ctx.stroke();}
   else{ctx.arc(x,y,4,0,Math.PI*2);ctx.fill();}
  }
 }
}
function drawCharts(){drawChart('callsChart','calls');drawChart('timeChart','elapsedMs');}
$('benchExport').addEventListener('click',()=>{
 if(!bench)return;
 const lines=['case,range_size,method,status,calls,mean_solve_ms,mean_p95_check_ms,solves_per_second'];
 for(const r of bench.rows)for(const m of ['linear','binary']){const s=r[m];lines.push([r.case,r.rangeSize,m,s.status,s.calls,s.elapsedMs,s.p95CheckMs,s.solvesPerSecond??''].join(','));}
 download('thresholdfit-benchmarks.csv',lines.join('\n'));
});
new ResizeObserver(()=>{drawRiver();drawCharts();if(!$('map').hidden)renderMap();}).observe(document.querySelector('main'));
request('/api/health').then(()=>{$('apiStatus').textContent='API connected';document.querySelector('.system').classList.add('connected');}).catch(()=>{$('apiStatus').textContent='API unavailable';});
// Algorithm replay: decisions come from the actual server trace.
let replayIndex=0,replayTimer=null;
function stopReplay(){
 if(replayTimer!==null){clearInterval(replayTimer);replayTimer=null;}
 $('playSteps').textContent='▶ Play';
}
function resetAlgorithmReplay(){stopReplay();replayIndex=0;renderReplay();}
function renderReplay(){
 if(!last)return;
 const {data,positions,unit}=last, b=data.binary,steps=b.trace,t=steps[replayIndex];
 if(!t)return;
 $('stepCounter').textContent='Step '+(replayIndex+1)+' of '+steps.length;
 $('stepInput').textContent=fmt(positions.length)+' sites · '+fmt(data.k)+' sensors';
 $('prevStep').disabled=replayIndex===0;$('nextStep').disabled=replayIndex===steps.length-1;$('playSteps').disabled=steps.length<=1;
 $('stepLow').textContent=fmt(t.lo);$('stepMid').textContent=fmt(t.mid)+' '+unit;$('stepHigh').textContent=fmt(t.hi);
 const interval=Math.max(1,data.hi-data.lo),pct=v=>Math.max(0,Math.min(100,(v-data.lo)/interval*100));
 $('stepRange').style.left=pct(t.lo)+'%';$('stepRange').style.width=Math.max(0.5,pct(t.hi)-pct(t.lo))+'%';$('stepMarker').style.left='calc('+pct(t.mid)+'% - 2px)';
 const nextLo=t.feasible?t.mid+1:t.lo,nextHi=t.feasible?t.hi:t.mid-1;
 const consequence=nextLo>nextHi?'The search interval is now empty. Return the best feasible distance found.':('Next range: ['+fmt(nextLo)+', '+fmt(nextHi)+'].');
 $('stepExplanation').textContent=(t.feasible?'FEASIBLE — all '+fmt(data.k)+' sensors fit. Save this distance and move LOW to MID + 1.':'INFEASIBLE — fewer than '+fmt(data.k)+' sensors fit. Move HIGH to MID − 1.')+' '+consequence;
 const container=$('greedySites');container.replaceChildren();
 let count=0,previous=null,examined=0;
 for(const position of positions){
  const gap=previous===null?null:position-previous,selected=previous===null||gap>=t.mid;
  examined++;
  if(examined<=18){
   const chip=document.createElement('div');chip.className='greedy-chip '+(selected?'taken':'skipped');
   const label=document.createElement('strong');label.textContent=fmt(position)+' '+unit;
   const reason=document.createElement('span');reason.textContent=gap===null?'First site · select':fmt(gap)+(selected?' ≥ ':' < ')+fmt(t.mid)+(selected?' · select':' · skip');
   chip.append(label,reason);container.append(chip);
  }
  if(selected){previous=position;count++;if(count===data.k)break;}
 }
 $('greedySummary').textContent='Selected '+fmt(count)+' of '+fmt(data.k)+' required sensors at '+fmt(t.mid)+' '+unit+'. '+(examined>18?'Showing the first 18 of '+fmt(examined)+' examined sites.':'Examined '+fmt(examined)+' sites.');
 $('optimalityProof').textContent=b.status==='OPTIMAL'?'Exact optimum: '+fmt(b.answer)+' '+unit+' is feasible; '+fmt(b.answer+1)+' '+unit+' is '+(b.answer===data.hi?'beyond the search range.':'infeasible. This proves no larger in-range answer works.'):'No feasible answer exists in the search range.';
}
$('prevStep').addEventListener('click',()=>{stopReplay();if(replayIndex>0){replayIndex--;renderReplay();}});
$('nextStep').addEventListener('click',()=>{stopReplay();if(last&&replayIndex<last.data.binary.trace.length-1){replayIndex++;renderReplay();}});
$('playSteps').addEventListener('click',()=>{
 if(!last)return;
 if(replayTimer!==null){stopReplay();return;}
 if(replayIndex===last.data.binary.trace.length-1){replayIndex=0;renderReplay();}
 $('playSteps').textContent='❚❚ Pause';
 replayTimer=setInterval(()=>{if(replayIndex<last.data.binary.trace.length-1){replayIndex++;renderReplay();}else stopReplay();},1300);
});

// Live benchmark: normal compare endpoint, separate from the assignment's saved measurements.
$('customBenchForm').addEventListener('submit',async e=>{
 e.preventDefault();
 const n=Number($('benchN').value),hi=Number($('benchRange').value),k=Number($('benchK').value),button=$('runCustomBench');
 const status=$('customBenchStatus'),body=$('customBenchResults'),bars=$('customBenchBars'),note=$('customBenchNote');
 if(button.disabled)return;
 if(!Number.isInteger(n)||!Number.isInteger(hi)||!Number.isInteger(k)||n<2||n>50000||hi<n-1||hi>1000000||k<2||k>n){status.textContent='Choose 2–50,000 sites, a maximum distance at least sites − 1 (up to 1,000,000), and 2 ≤ sensors ≤ sites.';return;}
 const positions=Array.from({length:n},(_,i)=>Math.floor(i*hi/(n-1)));
 const samples={linear:[],binary:[]};button.disabled=true;body.replaceChildren();bars.replaceChildren();note.textContent='';
 try{
  for(let i=0;i<5;i++){
   status.textContent='Running trial '+(i+1)+' of 5…';
   const result=await request('/api/compare',{positions,k,lo:0,hi});
   for(const method of ['linear','binary'])samples[method].push(result[method]);
  }
  const mean=(runs,key)=>runs.reduce((total,r)=>total+r[key],0)/runs.length;
  const maxCalls=Math.max(...['linear','binary'].map(m=>mean(samples[m],'calls')),1);
  for(const method of ['linear','binary']){
   const runs=samples[method],completed=runs.filter(r=>r.status==='OPTIMAL').length,elapsed=mean(runs,'elapsedMs'),calls=mean(runs,'calls');
   const row=document.createElement('tr');
   for(const text of [method==='linear'?'Linear probing':'Binary search',completed+'/5'+(completed<5?' · capped':''),fmt(calls),ms(elapsed),ms(mean(runs,'p95CheckMs')),completed===5&&elapsed>0?num(1000/elapsed):'—']){
    const cell=document.createElement('td');cell.textContent=text;row.append(cell);
   }
   body.append(row);
   const item=document.createElement('div');item.className='compare-row';
   const label=document.createElement('strong');label.textContent=method==='linear'?'Linear probing':'Binary search';
   const value=document.createElement('span');value.textContent=fmt(calls)+' mean calls'+(completed<5?' (capped)':'');
   const bg=document.createElement('div');bg.className='bar-bg';const bar=document.createElement('div');bar.className='bar '+method;bar.style.width=Math.max(1,100*calls/maxCalls)+'%';bg.append(bar);item.append(label,value,bg);bars.append(item);
  }
  status.textContent='Completed 5 trials · '+fmt(n)+' sites · '+fmt(hi+1)+' candidate distances · optimum '+fmt(samples.binary[0].answer)+'.';
  note.textContent=samples.linear.every(r=>r.status==='OPTIMAL')?'Both methods completed. Results are live server search timings, not the recorded assignment benchmark.':'Linear probing was capped; its partial time is not a completed solve time or speedup. Recorded assignment results remain unchanged.';
 }catch(err){status.textContent='Custom benchmark failed: '+err.message;body.textContent='No complete 5-trial summary.';}
 finally{button.disabled=false;}
});

// Geographic map using Web Mercator coordinates and optional OpenStreetMap tiles.
// The optimizer receives cumulative straight-line offsets, not latitude/longitude.
const geo={lat:17.374,lon:78.480,zoom:13,sites:[],selected:new Set(),tiles:new Map(),busy:false,revision:0,pointer:null};
const TILE=256,MAXLAT=85.05112878;
function project(lat,lon,z=geo.zoom){
 const size=TILE*2**z,r=Math.max(-MAXLAT,Math.min(MAXLAT,lat))*Math.PI/180;
 return {x:(lon+180)/360*size,y:(1-Math.asinh(Math.tan(r))/Math.PI)/2*size};
}
function unproject(x,y,z=geo.zoom){
 const size=TILE*2**z;return {lon:normalizeLon(x/size*360-180),lat:Math.atan(Math.sinh(Math.PI*(1-2*y/size)))*180/Math.PI};
}
function normalizeLon(lon){return ((lon+180)%360+360)%360-180;}
function mapOrigin(){
 const rect=$('geoMap').getBoundingClientRect(),p=project(geo.lat,geo.lon);
 return {left:p.x-rect.width/2,top:p.y-rect.height/2,w:rect.width,h:rect.height};
}
function renderMap(){
 if($('map').hidden)return;
 const {left,top,w,h}=mapOrigin();if(!w||!h)return;
 // Never issue an unbounded tile grid if CSS fails to load or a viewport is malformed.
 if(w>1600||h>700){$('mapTileStatus').textContent='Map layout unavailable. Refresh the page or use coordinate entry.';return;}
 const desired=new Set(),n=2**geo.zoom;
 for(let ty=Math.floor(top/TILE);ty<=Math.floor((top+h)/TILE);ty++){
  if(ty<0||ty>=n)continue;
  for(let tx=Math.floor(left/TILE);tx<=Math.floor((left+w)/TILE);tx++){
   const key=geo.zoom+'/'+tx+'/'+ty;desired.add(key);
   let img=geo.tiles.get(key);
   if(!img){
    img=document.createElement('img');img.alt='';img.draggable=false;img.referrerPolicy='strict-origin-when-cross-origin';
    img.addEventListener('error',()=>{$('mapTileStatus').textContent='Some map tiles are unavailable. The coordinate grid and placement tools still work.';});
    img.src='https://tile.openstreetmap.org/'+geo.zoom+'/'+((tx%n+n)%n)+'/'+ty+'.png';
    geo.tiles.set(key,img);$('geoTiles').append(img);
   }
   img.style.left=(tx*TILE-left)+'px';img.style.top=(ty*TILE-top)+'px';
  }
 }
 for(const [key,img] of geo.tiles)if(!desired.has(key)){img.remove();geo.tiles.delete(key);}
 const c=setupCanvas($('geoOverlay'));if(!c)return;
 const {ctx}=c,world=TILE*2**geo.zoom,center=left+w/2;
 const points=geo.sites.map(p=>{const xy=project(p.lat,p.lon);return {x:xy.x+Math.round((center-xy.x)/world)*world-left,y:xy.y-top};});
 if(points.length){
  ctx.strokeStyle='#087f76';ctx.lineWidth=3;ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();
  points.forEach((p,i)=>{
   const active=geo.selected.has(i);ctx.beginPath();ctx.arc(p.x,p.y,active?10:7,0,Math.PI*2);ctx.fillStyle=active?'#087f76':'#66797b';ctx.fill();ctx.lineWidth=2;ctx.strokeStyle='white';ctx.stroke();
   if(points.length<=35){ctx.fillStyle='white';ctx.font='bold 10px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(i+1),p.x,p.y);}
  });
 }
}
function distanceMetres(a,b){
 const rad=Math.PI/180,dlat=(b.lat-a.lat)*rad,dlon=(b.lon-a.lon)*rad;
 const x=Math.sin(dlat/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(dlon/2)**2;
 return 6371000*2*Math.asin(Math.sqrt(Math.min(1,x)));
}
function mapOffsets(){
 let total=0;return geo.sites.map((p,i)=>{if(i)total+=distanceMetres(geo.sites[i-1],p);return Math.round(total);});
}
function refreshMapSites(){
 geo.revision++;geo.selected.clear();
 const offsets=mapOffsets(),list=$('mapSites');list.replaceChildren();
 geo.sites.forEach((p,i)=>{const tr=document.createElement('tr');for(const v of [String(i+1),fmt(offsets[i])]){const td=document.createElement('td');td.textContent=v;tr.append(td);}tr.title=p.lat.toFixed(6)+', '+p.lon.toFixed(6);list.append(tr);});
 $('mapCount').textContent=fmt(geo.sites.length)+' candidate sites';
 $('mapError').textContent='';$('mapResult').textContent='Select sites, then optimize to highlight the chosen sensors.';
 $('mapUndo').disabled=!geo.sites.length;$('mapOptimize').disabled=geo.sites.length<2||geo.busy;$('mapUsePlanner').disabled=geo.sites.length<2||geo.busy;
 renderMap();
}
function addMapPoint(lat,lon){
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>85||Math.abs(lon)>180){$('mapError').textContent='Enter valid latitude (−85 to 85) and longitude (−180 to 180).';return;}
 if(geo.sites.length>=250){$('mapError').textContent='Map mode supports up to 250 clicked sites; use CSV for larger datasets.';return;}
 const point={lat,lon:normalizeLon(lon)};
 if(geo.sites.some(p=>distanceMetres(p,point)<1)){ $('mapError').textContent='Choose a distinct site at least one metre from existing sites.';return; }
 geo.sites.push(point);refreshMapSites();
}
function mapPayload(){
 const positions=mapOffsets(),k=Number($('mapK').value);
 if(positions.length<2||!Number.isInteger(k)||k<2||k>positions.length)throw new Error('Choose between 2 and the number of candidate sites for the sensor count.');
 if(positions.some((x,i)=>i&&x<=positions[i-1]))throw new Error('Candidate offsets must be distinct; spread the sites farther apart.');
 return {positions,k};
}
$('geoMap').addEventListener('pointerdown',e=>{
 if(e.target.closest('button,a')||e.button!==0)return;
 geo.pointer={id:e.pointerId,x:e.clientX,y:e.clientY};$('geoMap').setPointerCapture(e.pointerId);
});
$('geoMap').addEventListener('pointerup',e=>{
 const start=geo.pointer;geo.pointer=null;if(!start||start.id!==e.pointerId)return;
 const dx=e.clientX-start.x,dy=e.clientY-start.y;
 if(Math.hypot(dx,dy)>6){
  const p=project(geo.lat,geo.lon),next=unproject(p.x-dx,p.y-dy);geo.lat=Math.max(-85,Math.min(85,next.lat));geo.lon=next.lon;renderMap();return;
 }
 const rect=$('geoMap').getBoundingClientRect(),o=mapOrigin(),p=unproject(o.left+e.clientX-rect.left,o.top+e.clientY-rect.top);
 addMapPoint(p.lat,p.lon);
});
$('geoMap').addEventListener('pointercancel',()=>{geo.pointer=null;});
function zoomMap(change){geo.zoom=Math.max(3,Math.min(18,geo.zoom+change));renderMap();}
$('zoomIn').addEventListener('click',()=>zoomMap(1));$('zoomOut').addEventListener('click',()=>zoomMap(-1));
$('mapAdd').addEventListener('click',()=>{
 if(!$('mapLat').value.trim()||!$('mapLon').value.trim()){$('mapError').textContent='Enter both coordinates.';return;}
 const lat=Number($('mapLat').value),lon=Number($('mapLon').value);
 if(Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=85&&Math.abs(lon)<=180){geo.lat=lat;geo.lon=normalizeLon(lon);addMapPoint(lat,lon);renderMap();}
 else $('mapError').textContent='Enter valid coordinates.';
});
$('mapDemo').addEventListener('click',()=>{
 geo.lat=17.374;geo.lon=78.480;geo.zoom=13;
 geo.sites=[{lat:17.3710,lon:78.454},{lat:17.3721,lon:78.463},{lat:17.3735,lon:78.474},{lat:17.3730,lon:78.485},{lat:17.3762,lon:78.494},{lat:17.3785,lon:78.505}];$('mapK').value=3;refreshMapSites();
});
$('mapClear').addEventListener('click',()=>{geo.sites=[];refreshMapSites();});
$('mapUndo').addEventListener('click',()=>{geo.sites.pop();refreshMapSites();});
$('mapK').addEventListener('input',()=>{geo.revision++;geo.selected.clear();$('mapResult').textContent='Sensor count changed. Optimize again.';renderMap();});
$('mapOptimize').addEventListener('click',async()=>{
 if(geo.busy)return;let payload;
 try{payload=mapPayload();}catch(err){$('mapError').textContent=err.message;return;}
 const revision=geo.revision;geo.busy=true;$('mapOptimize').disabled=true;$('mapUsePlanner').disabled=true;$('mapError').textContent='';$('mapResult').textContent='Optimizing…';
 try{
  const result=await request('/api/optimize',payload);
  if(revision!==geo.revision)return;
  const b=result.binary,selected=new Set(b.selected);
  geo.selected=new Set(payload.positions.flatMap((p,i)=>selected.has(p)?[i]:[]));
  $('mapResult').textContent=b.status==='OPTIMAL'?'Optimal spacing: '+fmt(b.answer)+' m · '+fmt(b.selected.length)+' sensors · '+fmt(b.calls)+' feasibility checks.':'No feasible placement.';
  renderMap();
 }catch(err){if(revision===geo.revision)$('mapError').textContent=err.message;}
 finally{geo.busy=false;$('mapOptimize').disabled=geo.sites.length<2;$('mapUsePlanner').disabled=geo.sites.length<2;}
});
$('mapUsePlanner').addEventListener('click',()=>{
 try{
  const payload=mapPayload();
  if(busy)throw new Error('Wait for the current planner calculation to finish.');
  $('positions').value=payload.positions.join(', ');$('sensorCount').value=payload.k;$('unit').value='m';count();
  document.querySelector('.nav[data-tab="planner"]').click();run();
 }catch(err){$('mapError').textContent=err.message;}
});
refreshMapSites();
count();drawRiver();run();
