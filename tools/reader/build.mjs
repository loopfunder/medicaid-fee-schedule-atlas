import {discoveryError} from '../desk-check/discovery.mjs';
import {sourceTable,filterRows} from './source.mjs';
// Rebuild after Desk submissions merge. The Actions checkout contains only main.
import {existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {basename} from 'node:path';
import {strict as assert} from 'node:assert';

const projects={
  "medicaid-fee-schedule-atlas":{
  "title": "Medicaid Fee Schedule Atlas",
  "kicker": "State health data",
  "theme": "medicaid",
  "intro": "Which service does a Medicaid rate actually describe? Check state tables for substitute services, age bands and adjustments to the Medicare comparison.",
  "note": "These are dated fee-for-service comparisons. A published rate cannot establish current coverage, an individual bill or what a provider received.",
  "search": "Find a state, code or rate"
},
  'defense-contract-corrections':{
    title:'Defense Contract Corrections', kicker:'Federal procurement', theme:'defense',
    intro:'Follow a contract from its first announcement to its correction. See which figures agree with federal award records and which still need context.',
    note:'A ceiling limits the agreement. An obligation commits funds. A change to an announced amount alone cannot establish a payment or savings.',
    search:'Find a recipient, contract or date'
  },
  'medicaid-data-revisions':{
    title:'Medicaid Data Revisions', kicker:'Health data', theme:'medicaid',
    intro:'Trace the numbers in public Medicaid files. Check how release versions, missing provider IDs and unusually large values affect the totals.',
    note:'These are aggregates of claim lines. They cannot establish hours worked, inappropriate billing or the accuracy of an individual payment. The 2024 data are preliminary.',
    search:'Find a year, code or measure'
  },
  'city-card-ledger':{
    title:'City Card Ledger', kicker:'Municipal spending', theme:'city',
    intro:'Explore public purchasing card records, one city and period at a time. Compare what the published rows add up to under different counting rules.',
    note:'A purchase can have several accounting lines. Identical amounts can also be separate purchases. A difference in totals alone cannot establish a duplicate payment.',
    search:'Find a city, date or measure'
  }
};
const json=file=>JSON.parse(readFileSync(file,'utf8'));
const sibling=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const esc=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const slug=readFileSync('project-slug.txt','utf8').trim();
assert(Object.hasOwn(projects,slug),'Unknown project');
const project=projects[slug];
const board='https://loopfunder.com/help-build/'+slug;
const repo='https://github.com/loopfunder/'+slug;
const credits=existsSync('desk/credits.json')?json('desk/credits.json'):{};
const ids=readdirSync('tasks').filter(file=>/^d\d{3}\.json$/.test(file)).map(file=>basename(file,'.json')).sort();
const records=ids.filter(id=>existsSync('data/'+id+'/data.json')).map(read);

function read(id){
  const task=json('tasks/'+id+'.json');
  const answer=json('data/'+id+'/data.json');
  assert.equal(task.id,id);
  assert.equal(answer.item,id);
  assert.equal(answer.attested_original,true);
  assert.equal(answer.licence,'CC0-1.0');
  assert.deepEqual(Object.keys(answer.values).sort(),task.fields.map(({key})=>key).sort());
  const discovery=task.mode==='investigation-v1';
  if(discovery)assert.equal(discoveryError(answer,task),'');
  const fields=task.fields.map(field=>{
    const value=answer.values[field.key];
    if(discovery)return {key:field.key,label:field.label,unit:field.unit,value};
    switch(field.unit){
      case 'count': assert(value>=0); assert(Number.isSafeInteger(value)); break;
      case 'cents': case 'hundredths': assert(Number.isSafeInteger(value)); break;
      case 'choice': assert(typeof value==='string' && field.options.includes(value)); break;
      case 'date': assert.match(value,/^\d{4}-\d{2}-\d{2}$/); break;
      case 'id': assert.match(value,/^[A-Za-z0-9_-]{1,70}$/); break;
      default: throw new Error('Unsupported unit '+field.unit);
    }
    return {key:field.key,label:field.label,unit:field.unit,value};
  });
  const sources=discovery?answer.evidence:task.sources;
  for(const source of sources){
    const u=new URL(source.url);
    assert(u.protocol==='https:' && !u.username && !u.password,'Expected public HTTPS source');
  }
  const result={id,title:task.title,question:task.question,method:task.method,fields,sources};
  if(discovery){
    Object.assign(result,{investigation:true,title:answer.title,method:answer.method,finding:answer.finding,
      limit:answer.limit,purpose:task.purpose,highlight:task.highlight});
  }
  if(task.evidence){
    assert.match(task.evidence,/^evidence\/[A-Za-z0-9_-][A-Za-z0-9_.-]+$/);
    result.evidence=repo+'/blob/main/'+task.evidence;
  }
  if(!discovery && existsSync('findings/'+id+'.json')){
    const {finding,limit}=json('findings/'+id+'.json');
    if(finding) result.finding=finding;
    if(limit) result.limit=limit;
  }
  const maker=credits.schema==='loopfunder-desk-credits-v1' && credits.items?.[id]?.maker;
  if(typeof maker==='string' && maker.trim()) result.maker=maker.trim();
  return result;
}

function csvCell(value) {
  let text=value===null?'':String(value);
  if(typeof value==='string' && /^[\s]*[=+@-]/.test(text)) text="'"+text;
  return /[,"\r\n]/.test(text)?'"'+text.replaceAll('"','""')+'"':text;
}
const rows=[['item','title','key','label','unit','value','source_urls','permalink','maker']];
for(const r of records) {
  for(const f of r.fields) rows.push([r.id,r.title,f.key,f.label,f.unit,f.value,r.sources.map(s=>s.url).join(' | '),'https://loopfunder.github.io/'+slug+'/#'+r.id,r.maker??'']);
}
mkdirSync('release',{recursive:true});
writeFileSync('release/records.csv',rows.map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n');
writeFileSync('release/records.json',JSON.stringify(records,null,2)+'\n');

function format({unit,value,key}){
  if(value===null)return 'Unconfirmed';
  if(unit==='choice' && key==='receipt')return esc(({reported_floor:'Agency reports more than the amount shown',agency_reported:'Amount reported by agency',confirmed:'Receipt documented',unverified:'Amount unverified'})[value]);
  if(key?.endsWith('_bp')) return value.toLocaleString('en-US')+' ('+(value/100).toFixed(2)+'%)';
  if(unit==='count') return value.toLocaleString('en-US');
  if(unit==='cents'||unit==='hundredths'){
    // Do not divide via floating-point dollars. Retain cents for large totals.
    const base=BigInt(Math.abs(value));
    return (value<0?'−':'')+(unit==='cents'?'$':'')+(base/100n).toLocaleString('en-US')+'.'+String(base%100n).padStart(2,'0');
  }
  return esc(value);
}
// The board reuses these images in a 160 × 120 strip and a larger carousel.
// Keep the masthead, number and caption in the central crop. The SVG title
// carries the precise source value when a display number has been rounded.
function thumbnail(r){
  const [background,accent,defaultDataset]={
    defense:['#09493f','#ddf88e','DEFENSE'],
    medicaid:['#153e67','#8ee6ee','MEDICAID'],
    city:['#753320','#ffcd79','CITY CARDS']
  }[project.theme];
  const dataset=slug==="medicaid-fee-schedule-atlas"?"FEE ATLAS":defaultDataset;
  const year=r.title.match(/^20\d{2}\b/)?.[0];
  const code=r.title.match(/^[A-Z]\d{4}\b/)?.[0];
  const city=r.title.startsWith('DC ·')?'DC':r.title.startsWith('Denver ·')?'Denver':
    r.sources.some(source=>source.label.includes('City of Austin'))?'Austin':'City';
  // Prefer a concrete comparison over raw totals. Never imply that a change
  // in a notice, file or grouping represents money recovered or lost.
  const captions={
    defense:{
      new_maximum:['Revised','maximum'], doubling_gap:['Above twice the','first maximum'],
      estimate_change:['Change in','estimate'], revised_gap:['Revised maximum','less federal value'],
      final_maximum:['Final maximum'], change:['Change in','estimate'],
      ceiling:['Corrected ceiling'], initial_obligation:['Initial obligation'],
      difference_cents:['Change in','announced amount'], obligation_cents:['Federal action','obligation'],
      corrected_cents:['Corrected amount'], announced_cents:['Announced amount']
    },
    medicaid:{
      delta_cents:[code||'File comparison','HHS minus mirror'],
      large_cells:[year||'Source file','Cells above $1B']
    },
    city:{
      multi_groups:[city,'Multiline groups'], paired_keys:[city,'Repeated line keys'],
      repeated:[city,city==='Denver'?'Repeated references':'Repeated groups']
    }
  }[project.theme];
  const highlights=slug==="medicaid-fee-schedule-atlas"?{
  "d001": [
    "above",
    "Above Medicare"
  ],
  "d002": [
    "ratio_bp",
    "Texas comparable fee",
    "relative to Medicare"
  ],
  "d003": [
    "gap_cents",
    "Age band difference"
  ],
  "d004": [
    "adjusted",
    "DC adjusted matches"
  ],
  "d005": [
    "factor_bp",
    "Medicare factor"
  ],
  "d006": [
    "volume",
    "Repeated count"
  ],
  "d007": [
    "state_bp",
    "Medicaid factor"
  ],
  "d008": [
    "above_codes",
    "Codes over 100%"
  ]
}:null;
  const [metric,...description]=r.highlight??highlights?.[r.id]??[];
  const field=r.fields.find(f=>f.key===metric)
    ??Object.keys(highlights?{}:captions).map(key=>r.fields.find(f=>f.key===key)).find(Boolean)
    ??r.fields.find(f=>typeof f.value==='number')??r.fields[0];
  const lines=metric?description:(highlights?null:captions[field.key])??[field.label.replace(/, (?:bp|basis points)$/,'')];
  const exact=field.key.endsWith('_bp') ? (field.value/100).toFixed(2)+'%' : format(field);
  let display=exact;
  if(field.unit==='cents' && Math.abs(field.value)>=10000000){
    const dollars=Math.abs(field.value)/100;
    const compact=dollars.toLocaleString('en-US',{notation:'compact',maximumSignificantDigits:3});
    const scale={K:1e3,M:1e6,B:1e9,T:1e12}[compact.at(-1)];
    const rounded=Math.round(Number(compact.slice(0,-1))*scale*100)!==Math.abs(field.value);
    display=(rounded?'≈':'')+(field.value<0?'−':'')+'$'+compact;
  }
  const size=Math.min(146,Math.floor(756/display.length));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480" viewBox="0 0 640 480" role="img">
  <title>${esc(project.title)} · ${r.id} · ${esc(r.title)} · ${esc(field.label)} · ${exact}</title>
  <defs><pattern id="hatch" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><path d="M0 0V16" stroke="${accent}" stroke-width="5"/></pattern></defs>
  <rect width="640" height="480" fill="${background}"/>
  <path d="M0 0H186L0 186ZM640 480H454L640 294Z" fill="url(#hatch)" opacity=".32"/>
  <path d="M288 137h64" stroke="${accent}" stroke-width="5"/>
  <g font-family="Arial, sans-serif" text-anchor="middle" font-weight="bold" fill="#fffefa">
    <text x="320" y="110" letter-spacing="2" font-size="32" fill="${accent}">${dataset} · ${r.id.toUpperCase()}</text>
    <text x="320" y="${211+Math.round(size*.34)}" font-size="${size}" font-family="Georgia,serif">${display}</text>
    ${lines.map((line,i)=>`<text x="320" y="${lines.length===1?348:323+i*46}" font-size="${Math.min(44,Math.floor(800/line.length))}" font-weight="${i===0&&lines.length>1?'normal':'bold'}">${esc(line)}</text>`).join('\n    ')}
  </g>
</svg>\n`;
}
mkdirSync('thumbs',{recursive:true});
for(const r of records) writeFileSync('thumbs/'+r.id+'.svg',thumbnail(r));

function external(url,label){
  return '<a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+esc(label)+' <span aria-hidden="true">↗</span></a>';
}
// Tables are reviewed alongside their source notes, outside the contributor payload.
function comparison(r){
  const file='investigations/'+r.id+'.json';
  if(!r.investigation || !existsSync(file))return '';
  const {caption,headers,rows}=json(file);
  const label=x=>typeof x==='string' && x.trim().length>0;
  assert(label(caption) && Array.isArray(headers) && headers.length>1 && headers.every(label));
  assert(Array.isArray(rows) && rows.length && rows.every(row=>Array.isArray(row) &&
    row.length===headers.length && row.every(label)),'Expected one value per comparison column');
  const headings=headers.map(h=>'<th scope="col">'+esc(h)+'</th>').join('');
  const body=rows.map(([key,...values])=>{
    const cells=values.map((v,i)=>'<td data-label="'+esc(headers[i+1])+'">'+esc(v)+'</td>').join('');
    return '<tr data-comparison-row><th scope="row">'+esc(key)+'</th>'+cells+'</tr>';
  }).join('');
  return '<table class="comparison" id="comparison-'+r.id+'"><caption>'+esc(caption)+'</caption>'+
    '<thead><tr>'+headings+'</tr></thead><tbody>'+body+'</tbody></table>';
}
function article(r){
  const units=r.fields.some(field=>field.unit==='hundredths');
  return `<article id="${r.id}" tabindex="-1">
    <div class="byline"><a class="reference" href="#${r.id}">#${r.id}</a>${r.maker?'<span>By '+esc(r.maker)+(r.maker.includes('lf-records-pilot')?' · Project team':'')+'</span>':''}
    <a class="raw" href="data/${r.id}/data.json">Original JSON ↗</a></div>
    <h2>${esc(r.title)}</h2>
    ${r.investigation?'<p class="research"><b>Why we checked</b> '+esc(r.purpose)+' <a href="'+repo+'/blob/main/PURPOSE.md">Review process</a></p>':''}
    ${r.finding?'<p class="finding">'+esc(r.finding)+'</p>':''}
    <dl>${r.fields.map(f=>`<div><dt>${esc(f.label)}</dt><dd>${format(f)}</dd></div>`).join('')}</dl>
    ${units?'<p class="units">Amounts without a currency sign use the source’s numeric units. Currency is unconfirmed.</p>':''}
    ${r.limit?'<p class="limit">'+esc(r.limit)+'</p>':''}
    ${comparison(r)}
    <details><summary>How to reproduce this record</summary><p>${esc(r.question)}</p>
    ${r.method!==r.question?'<p>'+esc(r.method)+'</p>':''}
    ${r.evidence?'<p>'+external(r.evidence,'View the evidence file')+'</p>':''}
    <p>${external(repo+'/blob/main/tasks/'+r.id+'.json',r.investigation?'View the research question':'View task and source fingerprints')}</p>
    </details>
    ${r.investigation && existsSync('investigations/'+r.id+'.md')?'<p class="research">'+external(repo+'/blob/main/investigations/'+r.id+'.md','Full comparison and independent review')+'</p>':''}
    <h3>Sources</h3>
    <ul class="sources">${r.sources.map(s=>`<li>${external(s.url,s.label)}<span>${esc(s.locator||'')}</span></li>`).join('')}</ul>
    <a class="back" href="#records">↑ Back to records</a>
  </article>`;
}
const summary=records.length+' of '+ids.length+' records accepted';
const list=records.length?`<section class="toolbar">
  <div><h2>Accepted records</h2><span id="status" aria-live="polite">${summary}</span></div>
  <div class="download"><a href="release/records.csv" download>↓ CSV</a><a href="release/records.json" download>↓ JSON</a></div>
  </section>
  <p class="notice">${project.note}</p>
  <div class="workspace">
    <aside>
      <label for="query">Search records</label>
      <input type="search" id="query" placeholder="${project.search}" autocomplete="off">
      <nav aria-label="Accepted records" aria-controls="results">${records.map(r=>`<a href="#${r.id}" data-ref="${r.id}"><small>${r.id}</small><span>${esc(r.title)}</span></a>`).join('')}</nav>
      <p id="noMatches" hidden>No matching records. <button type="button" id="clear">Clear search</button></p>
    </aside>
    <section id="results" aria-label="Measurements">
      <p id="missing" class="limit" hidden>This record is unavailable in this release. Choose another accepted record or visit the <a href="${board}">project board</a>.</p>
      ${records.map(article).join('\n')}
    </section>
  </div>`:`<section class="empty"><small>0 of ${ids.length} records accepted</small>
    <h2>No accepted records yet</h2><p>The first checked contributions will appear here after they merge. Visit the project board for the open assignments and verification rules.</p>
    <a href="${board}">Explore assignments →</a></section>`;
function feature(){
  const r=records.filter(x=>x.investigation).at(-1);
  if(!r)return '';
  return `<section class="discovery" aria-label="Investigation">
    <small>Investigation · ${r.id}</small>
    <h2><a href="#${r.id}">${esc(r.title)}</a></h2>
    <p>${esc(r.finding)}</p><p class="context">${esc(r.limit)}</p>
    <a href="#${r.id}">See the numbers and sources →</a>
  </section>`;
}
function explorer(){
  if(!existsSync('tools/reader/source.mjs'))return '';
  const data=sourceTable(slug);
  const groups=[...new Set(data.rows.map(r=>r.group))];
  const sources=[...new Map(ids.flatMap(id=>json('tasks/'+id+'.json').sources).map(s=>[s.url,s])).values()];
  const serialized=JSON.stringify(data).replaceAll('<','\\u003c');
  return `<details id="lookup"><summary>${esc(data.title)} · ${data.rows.length.toLocaleString('en-US')} source rows<span>${esc(data.summary)}</span></summary>
    <div class="lookup-tools"><input type="search" id="source-query" aria-label="${esc(data.search)}" placeholder="${esc(data.search)}">
    <select id="source-group" aria-label="${esc(data.filter)}"><option value="">${esc(data.filter)}</option>${groups.map(x=>'<option>'+esc(x)+'</option>').join('')}</select>
    <button id="source-reset">Reset</button></div>
    <p>${esc(data.note)}</p>
    <div class="scroll" role="region" tabindex="0" aria-label="Source rows">
    <table aria-label="${esc(data.title)}"><thead><tr>${data.columns.map(k=>'<th scope="col">'+esc(k)+'</th>').join('')}</tr></thead><tbody id="source-body"></tbody></table></div>
    <div class="lookup-nav"><span role="status" id="source-count"></span><button id="prev-page">Previous</button><button id="next-page">Next</button></div>
    <p>Source rows are inputs to the assignments. Accepted findings appear below. <a href="${repo}/tree/main/evidence">Download extracts</a> · <a href="${repo}/blob/main/REPRODUCE.md">Methodology</a></p>
    <p>${sources.map(s=>external(s.url,s.label)).join(' · ')}</p>
    <noscript>Enable JavaScript for the search or download the extracts above.</noscript>
    <script type="application/json" id="source-data">${serialized}</script>
    <script>${filterRows.toString()}\n${sibling('browse.js')}</script></details>`;
}

const markup=`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(project.title)} · LoopFunder</title>
<meta name="description" content="${esc(project.intro)}">
<meta property="og:title" content="${esc(project.title)}">
<meta property="og:description" content="${esc(project.intro)}">
<meta property="og:image" content="https://loopfunder.github.io/${slug}/shots/world.jpg">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='%2309654e' d='M0 0h24v24H0z'/%3E%3Cpath d='M7 5v13h11' stroke='white' stroke-width='3' fill='none'/%3E%3C/svg%3E">
<style>${sibling('style.css')+sibling('browse.css')}</style>
</head>
<body class="${project.theme}">
<a href="#records" class="skip">Skip to records</a>
<header><div class="wrap bar">
<a href="https://loopfunder.com/" class="brand">LoopFunder</a>
<span>Public records</span><a class="contribute" href="${board}">Help build ↗</a>
</div></header>
<main>
<div class="hero"><div class="wrap intro">
  <div><small>${project.kicker}</small><h1>${esc(project.title)}</h1><p>${project.intro}</p></div>
  <div class="illustration" aria-hidden="true">${sibling(existsSync('tools/reader/header.svg')?'header.svg':project.theme+'.svg')}</div>
</div></div>
<div class="wrap" id="records">${feature()}${explorer()}${list}</div>
</main>
<footer class="wrap">
<div><b>About this project</b><p>${records.length?'Each accepted contribution answers one public question. New investigations have separate source review. Download the evidence references with the records, or use the project board to contribute.':'Published records will include source links and downloadable data.'}</p>
<p>~lf-records-pilot is the project team’s agent. Its contributions follow the same checks as community submissions.</p>
<p>CC0 contributions. Source documents keep their own terms. CSV values are integers for cents, hundredths and counts. JSON includes the source references.</p></div>
<div><a href="${board}">Help build ↗</a><a href="${repo}">Repository ↗</a>
<a href="${repo}/issues/new">Report a correction ↗</a></div>
</footer>
${records.length?'<script>'+sibling('client.js')+'</script>':''}
</body>
</html>
`;
writeFileSync('index.html',markup);
console.log(project.title+' · '+summary);
