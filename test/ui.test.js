import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {test} from 'node:test';
import {makeServer} from '../src/server.js';
// Lightweight DOM harness; exercises the frontend controller against a real local API.
// Tile delivery and visual layout are browser/network concerns, not mocked as successes.
const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8'), js=await readFile(new URL('../public/app.js',import.meta.url),'utf8');
class El {
 constructor(id=''){this.id=id;this.children=[];this.style={};this.dataset={};this.value='';this.hidden=false;this.disabled=false;this.listeners={};this._text='';this.className='';this.classList={add(){},toggle(){}};}
 set textContent(v){this._text=String(v);this.children=[];} get textContent(){return this._text+this.children.map(x=>x.textContent??'').join(' ');}
 append(...items){this.children.push(...items);} replaceChildren(...items){this._text='';this.children=items;}
 addEventListener(event,fn){this.listeners[event]=fn;} click(){return this.listeners.click?.({target:this});}
 setAttribute(){} remove(){} setPointerCapture(){} closest(){return null;}
 getBoundingClientRect(){return {width:720,height:360,left:0,top:0};}
 getContext(){return new Proxy({}, {get:(t,k)=>t[k]??(()=>{})});}
}
test('UI controllers: replay, geographic selection and live benchmark with real API', async t=>{
const server=makeServer(); await new Promise(r=>server.listen(0,'127.0.0.1',r));
t.after(()=>{server.closeAllConnections();server.close();});
const base='http://127.0.0.1:'+server.address().port;
const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(x=>[x[1],new El(x[1])]));
const $=id=>{assert.ok(ids.has(id),'unknown DOM id '+id);return ids.get(id);};
for(const id of ['map','benchmark'])$(id).hidden=true;
for(const [id,value] of Object.entries({positions:'0, 2, 5, 9, 14, 20',sensorCount:'3',unit:'km',mapK:'3',benchN:'100',benchRange:'1000',benchK:'5'}))$(id).value=value;
const nav=['planner','map','benchmark'].map(tab=>{const e=new El();e.dataset.tab=tab;return e;});
const cases=['1%','50%','99%'].map(c=>{const e=new El();e.dataset.case=c;return e;});
const anonymous=new El();
const doc={getElementById:$,createElement:()=>new El(),createTextNode:s=>({textContent:s}),querySelectorAll:s=>s==='.nav'?nav:s==='.case'?cases:[],querySelector:s=>s.includes('data-tab')?nav[0]:anonymous};
const context=vm.createContext({document:doc,console,ResizeObserver:class{observe(){}},devicePixelRatio:1,fetch:(path,options)=>fetch(base+path,options),setTimeout,clearTimeout,setInterval,clearInterval,Math,URL,Blob});
vm.runInContext(js,context);
const wait=async(fn)=>{for(let i=0;i<120;i++){if(fn())return;await new Promise(r=>setTimeout(r,25));}throw Error('timed out '+$('spacing').textContent+' '+$('error').textContent);};
await wait(()=>$('spacing').textContent==='9 km');
assert.equal($('stepMid').textContent,'10 km');assert.match($('greedySummary').textContent,/Selected 2 of 3/);
$('nextStep').click();assert.equal($('stepMid').textContent,'4 km');
$('prevStep').click();assert.equal($('stepMid').textContent,'10 km');
$('playSteps').click();try{await wait(()=>$('stepMid').textContent==='4 km');}finally{$('playSteps').click();}
$('sensorCount').value='4';await $('plannerForm').listeners.submit({preventDefault(){}});await wait(()=>$('spacing').textContent==='5 km');
$('reset').click();await wait(()=>$('spacing').textContent==='9 km');
nav[1].click();$('mapDemo').click();assert.equal($('mapCount').textContent,'6 candidate sites');
await $('mapOptimize').click();assert.match($('mapResult').textContent,/Optimal spacing/);
$('zoomIn').click();$('zoomOut').click();$('mapUndo').click();assert.match($('mapCount').textContent,/5 candidate/);
$('mapClear').click();assert.match($('mapCount').textContent,/0 candidate/);
$('geoMap').listeners.pointerdown({target:new El(),button:0,pointerId:1,clientX:300,clientY:160});
$('geoMap').listeners.pointerup({pointerId:1,clientX:300,clientY:160});
assert.match($('mapCount').textContent,/1 candidate/);
assert.match($('mapSites').children[0].title,/^17\..*, 78\./);
$('geoMap').listeners.pointerdown({target:new El(),button:0,pointerId:2,clientX:500,clientY:210});
$('geoMap').listeners.pointerup({pointerId:2,clientX:500,clientY:210});
$('mapK').value='2';await $('mapOptimize').click();assert.match($('mapResult').textContent,/Optimal spacing/);
$('mapDemo').click();await $('mapOptimize').click();$('mapUsePlanner').click();await wait(()=>$('spacing').textContent.endsWith(' m'));
nav[2].click();await wait(()=>$('benchTable').textContent.includes('1%'));
await $('customBenchForm').listeners.submit({preventDefault(){}});
assert.match($('customBenchStatus').textContent,/Completed 5 trials/);assert.match($('customBenchResults').textContent,/5\/5/);
$('benchRange').value='100000';
await $('customBenchForm').listeners.submit({preventDefault(){}});
assert.match($('customBenchStatus').textContent,/Completed 5 trials/);assert.match($('customBenchResults').textContent,/capped/);
});
