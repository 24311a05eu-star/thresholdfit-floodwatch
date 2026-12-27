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
 $('planner').hidden=target!=='planner';$('benchmark').hidden=target!=='benchmark';
 if(target==='benchmark'){loadBench();}else drawRiver();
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
new ResizeObserver(()=>{drawRiver();drawCharts();}).observe(document.querySelector('main'));
request('/api/health').then(()=>{$('apiStatus').textContent='API connected';document.querySelector('.system').classList.add('connected');}).catch(()=>{$('apiStatus').textContent='API unavailable';});
count();drawRiver();run();
