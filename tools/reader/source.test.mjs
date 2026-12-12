import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readCSV,sourceTable,filterRows} from './source.mjs';
const slug=readFileSync('project-slug.txt','utf8').trim();
test('the CSV reader handles commas, empty cells, escaped quotes and CRLF',()=>{
 assert.deepEqual(readCSV('a,b,c\r\n"x,y","quote""d",\r\n'),[{a:'x,y',b:'quote"d',c:''}]);
 assert.throws(()=>readCSV('a,b\n1'));
});
test('the source browser limits itself to the pinned scope and searches across fields',()=>{
 const table=sourceTable(slug);
 assert.ok(table.rows.every(row=>row.cells.length===table.columns.length && row.cells.every(v=>typeof v==='string')));
 assert.equal(filterRows(table.rows,'','').length,table.rows.length);
 assert.equal(filterRows(table.rows,'missing row xyz','').length,0);
 if(slug==='medicaid-fee-schedule-atlas'){
  assert.equal(table.rows.length,1007);
  assert.equal(filterRows(table.rows,'99416 comparable','Texas').length,1);
  assert.equal(filterRows(table.rows,'99213','California').some(r=>r.cells.includes('$82.02')),true);
  assert.equal(filterRows(table.rows,'','DC').length,23);
 }else if(slug==='inspector-general-recoveries'){
  assert.equal(table.rows.length,19);
  assert.ok(filterRows(table.rows,'2020-060','')[0].cells.includes('Withheld'));
  assert.ok(filterRows(table.rows,'2021-050','')[0].cells.includes('Unlisted'));
  assert.ok(filterRows(table.rows,'2023-006','')[0].cells.includes('$4,342'));
 }else{
  assert.equal(table.rows.length,18);
  assert.equal(filterRows(table.rows,'Increase Delay','').length,4);
  assert.equal(filterRows(table.rows,'','Matched').length,12);
  assert.ok(filterRows(table.rows,'distribution','')[0].cells.includes('−$42M'));
  assert.ok(filterRows(table.rows,'Procurement','')[0].cells.includes('Improvement'));
 }
});
