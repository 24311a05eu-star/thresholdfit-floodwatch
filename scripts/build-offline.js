// Build a standalone browser-only demo from the same production engine and UI.
import { readFile, writeFile } from 'node:fs/promises';
const read = name => readFile(new URL('../'+name, import.meta.url), 'utf8');
const [html, css, app, engineSource, apiSource, benchmark, sample] = await Promise.all(
  ['public/index.html','public/styles.css','public/app.js','src/engine.js','src/api.js','benchmarks/results.json','public/sample.csv'].map(read)
);
const engine = engineSource.replace(/^export /gm, '');
const api = apiSource.replace(/^import[^\n]*\n/, '').replace(/^export /gm, '');
const start = app.indexOf('async function request(path,body){');
const end = app.indexOf('async function run(){', start);
if (start < 0 || end < 0) throw Error('The frontend request adapter changed; update this builder.');
const adapter = `async function request(path,body){
 const result = handleApi(body?'POST':'GET',path,body??null,BENCHMARK);
 if(result.status>=400)throw new Error(result.body.error||'Request failed.');
 return result.body;
}
`;
const frontend = (app.slice(0,start)+adapter+app.slice(end))
  .replace("textContent='API connected'", "textContent='Offline mode'")
  .replace("$('unit').value='km'", "$('unit').value='m'");
const bundled = engine+'\n'+api+'\nconst BENCHMARK='+JSON.stringify(JSON.parse(benchmark))+';\n'+frontend;
const output = html
  .replace('<link rel="stylesheet" href="/styles.css">',()=>'<style>'+css+'</style>')
  .replace('href="/sample.csv"',()=> 'href="data:text/csv;charset=utf-8,'+encodeURIComponent(sample)+'" download="sample.csv"')
  .replace(' download="sample.csv" download',' download="sample.csv"')
  .replace('<option value="m">','<option value="m" selected>')
  .replace('Connecting</span>','Offline mode</span>')
  .replace('<footer>ThresholdFit / FloodWatch','<footer>Offline demo (no HTTP server) · ThresholdFit / FloodWatch')
  .replace('<script type="module" src="/app.js"></script>',()=>'<script>'+bundled.replace(/<\/script/gi,'<\\/script')+'</script>');
await writeFile(new URL('../START-HERE.html', import.meta.url),output);
console.log('Created START-HERE.html. Open it directly in your browser.');
