import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync,existsSync} from 'node:fs';
const read=f=>readFileSync(f,'utf8');
const slug=read('project-slug.txt').trim();
test('source lookup, public findings, precise highlight and provenance are rendered together',()=>{
 const result=spawnSync(process.execPath,['tools/reader/build.mjs'],{encoding:'utf8'});
 assert.equal(result.status,0,result.stderr);
 const page=read('index.html');
 if(existsSync('investigations/d019.json') && existsSync('data/d019/data.json')){
   const matrix=JSON.parse(read('investigations/d019.json'));
   assert.ok(page.includes('id="comparison-d019"'));
   const table=page.split('id="comparison-d019"')[1].split('</table>')[0];
   assert.equal((table.match(/data-comparison-row/g)||[]).length,matrix.rows.length);
   assert.ok(table.includes('<caption>'+matrix.caption+'</caption>'));
   for(const row of matrix.rows)assert.ok(table.includes('scope="row">'+row[0]+'</th>'));
   assert.ok(page.includes('Full comparison and independent review'));
 }
 assert.match(page,/id="source-data"/);
 const labels={'medicaid-fee-schedule-atlas':'Above Medicare','inspector-general-recoveries':'Closed recommendations','defense-it-tracker':'Higher cost and delay'};
 if(existsSync('data/d001/data.json')){
   assert.ok(read('thumbs/d001.svg').includes(labels[slug]));
   assert.ok(page.includes('id="d001"'));
   assert.ok(page.includes('How to reproduce this record'));
 }
 for(const id of Object.keys(JSON.parse(read('desk/checks.json')))){
   assert.equal(page.includes('<article id="'+id+'"'),existsSync('data/'+id+'/data.json'));
   if(existsSync('findings/'+id+'.json'))assert.ok(existsSync('data/'+id+'/data.json'));
 }
});
