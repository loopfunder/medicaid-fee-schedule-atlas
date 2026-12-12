import {discoveryError} from './discovery.mjs';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
// Deterministic pure-Node verifier for canonical data-file submissions (stage: data-check).
import { parseStrictJson } from './lib/strict-json.mjs';

export const STAGE = "data-check";
export const CHECKER_KIND = 'data-file';
export const ALLOWED_LICENCES = new Set(["CC0-1.0"]);
export const REQUIRE_ATTESTED_ORIGINAL = true;
export const MAX_BYTES = 65536;

const FORBIDDEN_TIMESTAMP_KEYS = new Set(['timestamp', 'created_at', 'updated_at', 'fetched_at', 'generated_at']);

export function verifySubmission({ itemId, files, text, bundleSha256 = '' }) {
  const fail = (reason) => ({ stage: STAGE, item_id: itemId, bundle_sha256: bundleSha256, accepted: false, reason });
  const raw = typeof text === 'string' ? text : (Array.isArray(files) && files.length === 1 ? files[0].text : null);
  if (typeof raw !== 'string' || raw.length === 0) return fail('submission file is empty');
  const bytes = Buffer.byteLength(raw, 'utf8');
  if (bytes > MAX_BYTES) return fail(`file size ${bytes} exceeds cap ${MAX_BYTES} bytes`);
  if (raw.includes('\r')) return fail('canonical file must use LF line endings (no CR)');
  if (!raw.endsWith('\n')) return fail('canonical file must end with a single trailing LF newline');

  let doc;
  try { doc = parseStrictJson(raw, { maxDepth: 10, maxLength: MAX_BYTES }); } catch (err) {
    return fail(`invalid strict JSON (${err.message})`);
  }
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return fail('root JSON value must be an object');

  const keys = Object.keys(doc);
  const sorted = [...keys].sort();
  if (!keys.every((k, idx) => k === sorted[idx])) {
    return fail('top-level JSON keys must be sorted alphabetically for a consistent record');
  }
  for (const k of keys) {
    if (FORBIDDEN_TIMESTAMP_KEYS.has(k)) return fail(`disallowed non-deterministic timestamp key '${k}'`);
  }
  if (typeof doc.licence !== 'string' || !ALLOWED_LICENCES.has(doc.licence)) {
    return fail(`licence '${doc.licence ?? 'missing'}' is not allowed (expected ${[...ALLOWED_LICENCES].join(' or ')})`);
  }
  if (REQUIRE_ATTESTED_ORIGINAL && doc.attested_original !== true) {
    return fail('attested_original must be boolean true');
  }

  if(!/^d\d{3}$/.test(itemId) || doc.item !== itemId) return fail('item must match the assigned slot');
  if (!doc.values || Array.isArray(doc.values) || typeof doc.values!=='object')
    return fail('expected exactly attested_original, item, licence and values');
  const read = path=>readFileSync(new URL('../../'+path,import.meta.url),'utf8');
  const hash = bytes=>createHash('sha256').update(bytes).digest('hex');
  const expected=JSON.parse(read('desk/checks.json'))[itemId];
  if(!expected) return fail('no reference for this item');
  const source=read('tasks/'+itemId+'.json');
  if(hash(source)!==expected.task) return fail('task changed since reference was checked');
  const task=JSON.parse(source);
  if(expected.kind==='investigation-v1' && task.mode==='investigation-v1' && task.id===itemId){
    if(JSON.stringify(doc)+'\n'!==raw)return fail('use compact JSON and one LF');
    const issue=discoveryError(doc,task);
    if(issue)return fail(issue);
    return {stage:STAGE,item_id:itemId,bundle_sha256:bundleSha256,accepted:true,
      summary:itemId+' evidence structure and arithmetic passed. Independent source review required.',
      stats:{keys:keys.length,bytes}};
  }
  if(keys.join()!=='attested_original,item,licence,values')return fail('incorrect top-level keys');
  if(task.id!==itemId || !/^evidence\/[a-zA-Z0-9_.-]+\.csv$/.test(task.evidence) || hash(read(task.evidence))!==expected.evidence)
    return fail('source extract changed since reference was checked');
  const fields=task.fields.map(f=>f.key).sort();
  if(JSON.stringify(fields)!==JSON.stringify(Object.keys(doc.values))) return fail('include every assigned field in alphabetical order');
  for(const {key,unit,options} of task.fields){
    const v=doc.values[key];
    const valid = unit==='date'?typeof v==='string' && /^\d{4}-\d\d-\d\d$/.test(v)
      :unit==='id'?typeof v==='string' && /^[a-zA-Z0-9_-]{1,70}$/.test(v)
      :unit==='choice'?options.includes(v)
      :unit==='count'?Number.isSafeInteger(v) && v>=0
      :['cents','hundredths'].includes(unit) && Number.isSafeInteger(v);
    if(!valid) return fail('check the unit and format for '+key);
  }
  if(JSON.stringify(doc)+'\n'!==raw) return fail('write compact UTF-8 JSON followed by one LF');
  if(hash(raw)!==expected.answer) return fail('recheck the source fields, units, signs and comparison method against tasks/'+itemId+'.json');

  return {
    stage: STAGE,
    item_id: itemId,
    bundle_sha256: bundleSha256,
    accepted: true,
    summary: `${itemId}: canonical record (${keys.length} keys, ${bytes} B)`,
    stats: { keys: keys.length, bytes },
  };
}
