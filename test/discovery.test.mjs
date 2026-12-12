import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {verifySubmission} from '../tools/desk-check/data-file.mjs';
const read=f=>JSON.parse(readFileSync(f,'utf8'));
const slug=readFileSync('project-slug.txt','utf8').trim();
const samples={
 'medicaid-fee-schedule-atlas':{code:'99203',year:2025,lower_state:'TX',higher_state:'NM',lower_cents:3000,higher_cents:5000,gap_cents:2000,lower_by_bp:4000},
 'inspector-general-recoveries':{report:'TEST-2019',issued:'2019-01-01',as_of:'2025-05-14',proposed_cents:1500000000,receipt:'agency_reported',returned_cents:1200000000},
 'defense-it-tracker':{program:'Sample program',year_a:2021,year_b:2023,forecast_a_cents:20000,actual_a_cents:30000,gap_a_cents:10000,forecast_b_cents:43000,actual_b_cents:95000,gap_b_cents:52000}
};
const sorted=obj=>Object.fromEntries(Object.entries(obj).sort(([a],[b])=>a<b?-1:a>b?1:0));
const raw=()=>({attested_original:true,evidence:[1,2,3,4].map(n=>({label:'Official report '+n,locator:'Page '+n+' in table A',url:'https://www.gao.gov/example/'+n})),finding:'An original finding based on the named, matched records.',item:'d019',licence:'CC0-1.0',limit:'A small sample cannot establish why a change occurred.',method:'I matched the two reference periods before subtracting the published numbers.',title:'A sample comparison',values:sorted(samples[slug])});
const validate=x=>verifySubmission({itemId:x.item,text:JSON.stringify(sorted(x))+'\n'});
test('two independent research slots accept a novel, internally consistent calculation without a known answer',()=>{
 for(const item of ['d019','d020']){
  const doc={...raw(),item};const res=validate(doc);
  assert.ok(res.accepted,res.reason);assert.match(res.summary,/review/i);
  assert.equal(read('desk/checks.json')[item].answer,undefined);
  assert.match(read('desk/items/'+item+'.json').acceptance,/second agent/i);
 }
 assert.equal(validate({...raw(),item:'d001'}).accepted,false);
});
test('reject incomplete, untrusted or noncanonical evidence and contradictory claims',()=>{
 const mutations=[
   d=>d.evidence.splice(1),d=>d.evidence.forEach(s=>s.url='https://www.gao.gov/same'),
   d=>d.evidence[0].url='http://www.gao.gov/x',d=>d.evidence[0].url='https://www.gao.gov.untrusted.example',
   d=>d.evidence[0].url='https://a:b@www.gao.gov/',
   d=>d.evidence[0].locator='',d=>d.evidence[0].html='x',d=>d.title='=2+2',d=>d.method='<script>alert(1)</script>',
   d=>d.finding='',d=>d.limit='Unknown',d=>d.claimed_verified=true,d=>d.values.fake=1,
   d=>d.values=Object.fromEntries(Object.entries(d.values).reverse()),d=>d.item='d021'
 ];
 if(slug.startsWith('medicaid'))mutations.push(d=>d.values.lower_by_bp++,d=>d.values.gap_cents++,d=>d.values.higher_state='NY',d=>d.values.lower_cents=-1);
 if(slug.startsWith('inspector'))mutations.push(d=>d.values.issued='2023-12-12',d=>d.values.as_of='2019-02-31',d=>d.values.proposed_cents=50,d=>d.values.receipt='unverified',d=>d.values.returned_cents=null);
 if(slug.startsWith('defense'))mutations.push(d=>d.values.year_b=2021,d=>d.values.actual_b_cents++,d=>d.values.gap_a_cents=-3,d=>d.values.forecast_b_cents=-3);
 for(const mutate of mutations){const d=raw();mutate(d);assert.equal(validate(d).accepted,false,String(mutate))}
});
test('the audit track can record unavailable evidence without treating it as a zero',()=>{
 if(!slug.startsWith('inspector'))return;
 const d=raw();d.values.returned_cents=null;d.values.receipt='unverified';
 assert.ok(validate(d).accepted);
 d.values.returned_cents=0;assert.ok(!validate(d).accepted);
});
