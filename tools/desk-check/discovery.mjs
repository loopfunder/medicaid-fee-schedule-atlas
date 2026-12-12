// The offline gate checks arithmetic and evidence format only. Source inspection is a separate review.
const sortedKeys=o=>Object.keys(o).sort().join(',');
const exact=(o,keys)=>o && typeof o==='object' && !Array.isArray(o) && sortedKeys(o)===keys && Object.keys(o).join(',')===keys;
const positive=n=>Number.isSafeInteger(n) && n>0;
const words=(s,min,max)=>typeof s==='string' && s===s.trim() && s.length>=min && s.length<=max &&
  !/^[=+@-]|[<>\p{Cc}\p{Cf}]/u.test(s);
function date(s) {
  if(typeof s!=='string' || !/^\d{4}-\d\d-\d\d$/.test(s))return false;
  const d=new Date(s);
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10)===s;
}
function official(raw){
  if(!words(raw,14,700)||/\s/.test(raw))return false;
  try{
    const u=new URL(raw);
    return u.protocol==='https:' && !u.username && !u.password && !u.port &&
      /(?:\.gov|\.state\.[a-z]{2}\.us)$/.test(u.hostname) && u.pathname!=='/';
  }catch{return false}
}
function neighbors(a,b){
  // Shared land or river boundaries. Excludes pairs that meet at a single corner.
  const borders='AL:FL,GA,MS,TN AR:LA,MO,MS,OK,TN,TX AZ:CA,NM,NV,UT CA:NV,OR CO:KS,NE,NM,OK,UT,WY CT:MA,NY,RI DC:MD,VA DE:MD,NJ,PA FL:GA GA:NC,SC,TN IA:IL,MN,MO,NE,SD,WI ID:MT,NV,OR,UT,WA,WY IL:IN,KY,MO,WI IN:KY,MI,OH KS:MO,NE,OK KY:MO,OH,TN,VA,WV LA:MS,TX MA:NH,NY,RI,VT MD:PA,VA,WV ME:NH MI:OH,WI MN:ND,SD,WI MO:NE,OK,TN MS:TN MT:ND,SD,WY NC:SC,TN,VA ND:SD NE:SD,WY NH:VT NJ:NY,PA NM:OK,TX NV:OR,UT NY:PA,VT OH:PA,WV OK:TX OR:WA PA:WV SD:WY TN:VA UT:WY VA:WV';
  const [first,last]=[a,b].sort();
  return borders.split(' ').some(s=>s.slice(0,2)===first && s.slice(3).split(',').includes(last));
}
export function discoveryError(d,t){
  if(!exact(d,'attested_original,evidence,finding,item,licence,limit,method,title,values'))return 'include only the required fields in alphabetical order';
  if(!words(d.title,8,118)||!words(d.finding,36,1000)||!words(d.limit,24,700)||!words(d.method,30,1100))
    return 'supply a concise title, finding, method and limitation as plain text';
  if(!Array.isArray(d.evidence)||d.evidence.length<2||d.evidence.length>10 ||
    d.evidence.some(s=>!exact(s,'label,locator,url')||!official(s.url)||!words(s.label,4,110)||!words(s.locator,8,420)))
    return 'provide 2–10 official HTTPS sources with labels and exact locators';
  if(new Set(d.evidence.map(s=>s.url.split('#')[0])).size<2)return 'cite separate official documents';
  const v=d.values;
  if(!exact(v,t.fields.map(f=>f.key).sort().join(',')))return 'match the assigned field names in alphabetical order';
  for(const f of t.fields){
    const x=v[f.key];
    const valid=f.unit==='cents'?positive(x)||(f.nullable===true && x===null):
      f.unit==='year'?Number.isInteger(x)&&x>=1990&&x<=2100:
      f.unit==='date'?date(x):
      f.unit==='choice'?f.options.includes(x):
      f.unit==='id'?typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,70}$/.test(x):
      f.unit==='count'?positive(x):
      f.unit==='text'?words(x,4,115):false;
    if(!valid)return 'check value and unit for '+f.key;
  }
  if(t.track==='fees'){
    if(!neighbors(v.lower_state,v.higher_state)||!/^[A-Z0-9]{5}$/.test(v.code))return 'check shared boundary and five-character code';
    if(v.gap_cents!==v.higher_cents-v.lower_cents)return 'subtract lower fee from higher fee';
    const n=BigInt(v.gap_cents),den=BigInt(v.higher_cents);
    if(v.lower_by_bp!==Number((20000n*n+den)/(2n*den))||v.lower_by_bp<2500)return 'check the percentage below the higher rate and the 25% threshold';
  }else if(t.track==='refunds'){
    if(v.issued>=t.cutoff ||v.as_of<v.issued||v.proposed_cents<1000000000)return 'verify report age, amount and follow-up chronology';
    if((v.receipt==='unverified')!==(v.returned_cents===null))return 'unverified money must stay unknown';
  }else if(t.track==='systems'){
    if(v.year_a>=v.year_b || d.evidence.length<3)return 'list both years in order and include at least three sources';
    for(const suffix of ['a','b']){
      if(v['actual_'+suffix+'_cents']-v['forecast_'+suffix+'_cents']!==v['gap_'+suffix+'_cents'])
        return 'check both positive actual-minus-projection differences';
    }
  }else return 'unknown research track';
  return '';
}
