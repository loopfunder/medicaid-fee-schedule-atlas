import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const program = fileURLToPath(new URL('./build.mjs', import.meta.url));

function site(t, slug='defense-contract-corrections') {
  const cwd=fs.mkdtempSync(path.join(process.cwd(),'.reader-test-'));
  t.after(()=>fs.rmSync(cwd,{force:true,recursive:true}));
  const put=(p,v)=>{
    const dest=path.join(cwd,p);
    fs.mkdirSync(path.dirname(dest),{recursive:true});
    fs.writeFileSync(dest,typeof v==='string'?v:JSON.stringify(v));
  };
  const task={id:'d001',title:'What changed?',question:'How large was the correction?',method:'Compare the published values.',
    sources:[{label:'Federal record',url:'https://api.usaspending.gov/',locator:'Example'}],
    evidence:'evidence/inputs.csv',
    fields:[{key:'amount',label:'Reported, USD',unit:'cents'},{key:'rows',label:'Rows',unit:'count'},{key:'rate',label:'Raw units',unit:'hundredths'}]};
  const answer={attested_original:true,item:'d001',licence:'CC0-1.0',values:{amount:-54337,rows:1036,rate:1000000}};
  put('project-slug.txt',slug+'\n');
  put('tasks/d001.json',task);
  put('tasks/d002.json',{...task,id:'d002',title:'Do not publish unmerged content'});
  put('findings/d002.json',{finding:'Unapproved finding',limit:'Caution'});
  const get=p=>fs.readFileSync(path.join(cwd,p),'utf8');
  function build(shouldPass=true) {
    assert.ok(fs.existsSync(program),'The public reader builder does not exist yet.');
    const result=spawnSync(process.execPath,[program],{cwd,encoding:'utf8'});
    if(!shouldPass) return assert.notEqual(result.status,0,'Bad record published');
    assert.equal(result.status,0,result.stderr);
    return {page:get('index.html'),json:JSON.parse(get('release/records.json')),csv:get('release/records.csv')};
  }
  return {build,put,task,answer,get,thumbs:()=>fs.readdirSync(path.join(cwd,'thumbs')).sort()};
}

test('Only merged cases get 4:3 thumbnails, signed values and pilot disclosure',t=>{
  const {build,put,task,answer,get,thumbs}=site(t);
  put('data/d001/data.json',answer);
  put('tasks/d001.json',{...task,fields:[{...task.fields[0],label:'Price <script> & tax'},...task.fields.slice(1)]});
  put('desk/credits.json',{schema:'loopfunder-desk-credits-v1',items:{d001:{maker:'~lf-records-pilot'}}});
  const {page}=build();
  assert.deepEqual(thumbs(),['d001.svg']);
  const svg=get('thumbs/d001.svg');
  assert.match(svg,/viewBox="0 0 640 480"/);
  assert.match(svg,/DEFENSE · D001/);
  assert.match(svg,/−\$543\.37/);
  assert.match(svg,/Price &lt;script&gt; &amp; tax/);
  assert.doesNotMatch(svg,/<script>|onload=|href=/);
  assert.match(page,/~lf-records-pilot is the project team’s agent/);
});

test('Thumbnail uses a file comparison for Medicaid and no currency for unconfirmed city amounts',t=>{
  for(const [slug,key,unit,value,caption] of [
    ['medicaid-data-revisions','delta_cents','cents',3111329642151,'≈$31.1B'],
    ['city-card-ledger','denver','hundredths',728143,'7,281.43']
  ]){
    const {build,put,task,answer,get}=site(t,slug);
    put('tasks/d001.json',{...task,title:'T1019 · Two files',fields:[{key,unit,label:'File difference'}]});
    put('data/d001/data.json',{...answer,values:{[key]:value}});
    build();
    const svg=get('thumbs/d001.svg');
    assert.ok(svg.includes(caption));
    if(unit==='cents') assert.match(svg,/T1019/);
    else assert.doesNotMatch(svg,/\$/);
  }
});

test('An empty desk publishes no pending source or finding and offers a path to contribute',t=>{
  const {build}=site(t);
  const {page,json,csv}=build();
  assert.deepEqual(json,[]);
  assert.equal(csv.trim().split(/\r?\n/).length,1);
  assert.match(page,/No accepted records yet/);
  assert.doesNotMatch(page,/Unapproved finding|Do not publish unmerged/);
  assert.match(page,/https:\/\/loopfunder\.com\/help-build\/defense-contract-corrections/);
});

test('Project build renders cents, unverified units, provenance and credited maker without inventing findings',t=>{
  const {build,put,answer}=site(t,'city-card-ledger');
  put('data/d001/data.json',answer);
  put('desk/credits.json',{schema:'loopfunder-desk-credits-v1',items:{d001:{maker:'demo-name'}}});
  const {page,json,csv}=build();
  assert.match(page,/−\$543\.37/);
  assert.match(page,/10,000\.00/);
  assert.doesNotMatch(page,/\$10,000\.00/);
  assert.match(page,/1,036/);
  assert.match(page,/demo-name/);
  assert.match(page,/href="#d001"/);
  assert.match(page,/https:\/\/github.com\/loopfunder\/city-card-ledger\/blob\/main\/evidence\/inputs.csv/);
  assert.match(page,/https:\/\/api.usaspending.gov\//);
  assert.equal(json.length,1);
  assert.equal(json[0].id,'d001');
  assert.equal(json[0].fields[0].value,-54337);
  assert.equal(csv.trim().split(/\r?\n/).length,4);
  assert.match(csv,/"Reported, USD"/);
  assert.match(csv,/-54337/);
  assert.doesNotMatch(page,/Unapproved finding|Do not publish unmerged/);
});

test('Findings appear only with a merged record and text cannot inject markup or spreadsheet formulas',t=>{
  const {build,put,task,answer}=site(t,'medicaid-data-revisions');
  put('data/d001/data.json',answer);
  put('tasks/d001.json',{...task,title:'=2+5'});
  put('findings/d001.json',{finding:'A measured difference <img onerror="go()">',limit:'Context missing.'});
  const {page,json,csv}=build();
  assert.match(page,/Context missing\./);
  assert.match(page,/A measured difference &lt;img/);
  assert.doesNotMatch(page,/<img onerror/);
  assert.match(csv,/'=2\+5/);
  assert.equal(json[0].title,'=2+5');
});

test('Reject swapped slot IDs, unsafe amounts, excess values and unsafe links',t=>{
  const {build,put,task,answer}=site(t);
  for(const bad of [{...answer,item:'d002'},{...answer,values:{...answer.values,amount:3.15}},
    {...answer,values:{...answer.values,amount:Number.MAX_SAFE_INTEGER+1}},{...answer,values:{...answer.values,other:'private'}}]){
    put('data/d001/data.json',bad);
    build(false);
  }
  put('data/d001/data.json',answer);
  put('tasks/d001.json',{...task,sources:[{...task.sources[0],url:'javascript:alert(0)'}]});
  build(false);
});

test('Optional files can be absent, dates, choices and contract IDs remain exact',t=>{
  const {task,put,answer,build}=site(t);
  put('tasks/d001.json',{...task,evidence:undefined,fields:[
    {key:'day',label:'Signed',unit:'date'},
    {key:'piid',label:'Identifier',unit:'id'},
    {key:'match',label:'Match',unit:'choice',options:['revised','original']}
  ]});
  put('data/d001/data.json',{...answer,values:{day:'2025-02-14',piid:'ABC04',match:'revised'}});
  const {page}=build();
  assert.match(page,/2025-02-14/);assert.match(page,/ABC04/);assert.match(page,/revised/);
  assert.doesNotMatch(page,/\bundefined\b/);
});
