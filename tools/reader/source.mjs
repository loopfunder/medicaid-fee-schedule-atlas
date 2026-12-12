import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

// Snapshot extracts have one line per row. Fail closed on broken quoting or alignment.
export function readCSV(text){
  function cells(line){
    const result=[];
    let value='', quoted=false;
    for(let i=0;i<line.length;i++){
      const c=line[i];
      if(c==='"'){
        if(quoted && line[i+1]==='"'){value+='"'; i++;}
        else quoted=!quoted;
      }else if(c===',' && !quoted){
        result.push(value);
        value='';
      }else value+=c;
    }
    assert(!quoted,'Incomplete quoted field');
    return result.concat(value);
  }
  const [header,...body]=text.trimEnd().split(/\r?\n/).map(cells);
  assert.equal(new Set(header).size,header.length);
  return body.map(values=>{
    assert.equal(values.length,header.length);
    return Object.fromEntries(header.map((key,i)=>[key,values[i]]));
  });
}
const read=name=>readCSV(readFileSync('evidence/'+name+'.csv','utf8'));
const usd=value=>value==='withheld'?'Withheld':value==='not in table'?'Unlisted':
  '$'+Number(value).toLocaleString('en-US',{maximumFractionDigits:6,minimumFractionDigits:Number(value)<1000?2:0});
const mm=x=>(x<0?'−':'')+'$'+Math.abs(x)+'M';
const row=(group,cells,extra='')=>({group,cells,extra});
export function filterRows(rows,query,group){
  const terms=query.trim().toLowerCase().split(/\s+/);
  return rows.filter(row=>{
    if(group && group!==row.group)return false;
    const text=[...row.cells,row.extra].join(' ').toLowerCase();
    return terms.every(q=>text.includes(q));
  });
}
export function sourceTable(slug){
  if(slug==='medicaid-fee-schedule-atlas'){
    const regions={TX:'Texas',CA:'California',DC:'DC'};
    return {
      title:'Look up a fee',search:'State, code or provider',filter:'All jurisdictions',
      summary:'Texas and California 2025 · Selected DC nurse practitioner lines 2026',
      note:'¹ Texas reports a comparable benefit for this code. DC percentages use 85% of the displayed Medicare amount. California may already reflect that adjustment. Fees show up to six decimal places. Use the extract for full precision.',
      columns:['Code','Source','Provider and context','Medicaid','Medicare shown','Reported ratio','Basis'],
      rows:read('rates').map(x=>row(regions[x.region],[
        x.source_code,regions[x.region]+' '+x.rate_year+' · '+(x.region==='DC'?'':'row ')+x.row,
        x.provider+' · '+x.context,usd(x.medicaid),usd(x.medicare_displayed),
        Number(x.report_pct).toFixed(x.region==='DC'?0:2)+'%',x.basis==='listed'?'Listed code':'¹ Comparable benefit'
      ],x.region+' '+x.code))
    };
  }
  if(slug==='inspector-general-recoveries'){
    return {
      title:'Look up an audit',search:'Report ID or amount',filter:'All outcomes',
      summary:'19 reports · Monetary benefits through March 2024 · Status on May 1, 2024',
      note:'Realized benefits can include several types of outcomes. Only the narrative can confirm receipt of a refund. Unlisted means the report has no Table 4 row. Withheld means the amount was omitted. Amounts retain source rounding.',
      columns:['DODIG report','Potential','Questioned','Better use','Realized','Closed','Open'],
      rows:read('reports').map(x=>row(!Number.isFinite(Number(x.realized_usd))?'Unknown amount':Number(x.realized_usd)>0?'Positive benefit':'Reported zero',[
        x.audit,usd(x.potential_usd),usd(x.questioned_usd),usd(x.better_use_usd),usd(x.realized_usd),x.closed,x.open
      ],'DODIG-'+x.audit))
    };
  }
  assert.equal(slug,'defense-it-tracker');
  const money=read('programs').filter(x=>x.program!=='Totals');
  const norm=name=>name.replaceAll('—','-');
  const table=year=>new Map(money.filter(r=>r.edition===year).map(r=>[norm(r.program),r]));
  const prev=table('2025'), now=table('2026');
  // Resolve Figure 4 labels only within the 2026 report. Historical joins stay exact.
  const nameMap={'Naval—Maintenance, Repair, and Overhaul':'Naval—Maintenance Repair and Overhaul',
    'Procurement Integrated Enterprise Environment E-Business Suite':'Procurement Integrated Enterprise Environment'};
  return {
    title:'Compare business systems',search:'Program, cost or schedule',filter:'All programs',
    summary:'GAO Figure 4 · Two editions of Table 1 · Dollars in millions',
    note:'The first two directions describe reported changes since January 2024. The FY24 difference compares annual actual cost with the earlier projection, a separate measure. A dash means no prior name match. FY25 compares a request with a projection. See the methodology for matching rules.',
    columns:['Business system','Cost','Schedule','FY24 plan','FY24 actual','FY24 difference','FY25 request','FY25 plan'],
    rows:read('figure4').map(x=>{
      const k=norm(nameMap[x.program]||x.program),p=prev.get(k),q=now.get(k);
      assert(q,'Missing Figure 4 crosswalk for '+x.program);
      return row(p?'Matched':'Current only',[x.program,x.cost_direction,x.schedule_direction,
        p?mm(p.projected):'—',mm(q.actual),p?mm(q.actual-p.projected):'—',p?mm(p.requested):'—',mm(q.projected)],k);
    })
  };
}
