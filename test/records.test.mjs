import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { verifySubmission } from '../tools/desk-check/data-file.mjs';

const check = (text, itemId = 'd001') => verifySubmission({text, itemId}).accepted;
const body = (item='d001') => JSON.stringify({attested_original:true,item,licence:'CC0-1.0',values:{sum:0}})+'\n';
test('a sorted JSON object with an invented amount fails',()=>assert.equal(check(body()),false));
test('the slot must exist and match the payload',()=>{
  assert.equal(check(body('d999'),'d999'),false);
  assert.equal(check(body('d002')),false);
});
test('no extra narratives, duplicate keys or alternate formatting',()=>{
  for(const raw of [body().replace('"item"','"extra":"x","item"'),body().replace('"sum":0','"sum":0,"sum":1'), body()+'\n',body().replace('\n','\r\n'),body().replace('true','false'),body().replace('CC0-1.0','MIT')])
    assert.equal(check(raw),false);
});
test('every case binds its task and source extract, and every accepted record verifies',()=>{
  const sha = p=>createHash('sha256').update(readFileSync(p)).digest('hex');
  const checks=JSON.parse(readFileSync('desk/checks.json'));
  assert.equal(Object.keys(checks).length,JSON.parse(readFileSync('tools/remix/project.json')).id_last.slice(1)*1);
  for(const [id, hash] of Object.entries(checks)){
    const taskPath='tasks/'+id+'.json', task=JSON.parse(readFileSync(taskPath));
    assert.equal(task.id,id);
    assert.equal(hash.task,sha(taskPath));
    if(Number(id.slice(1))<=18){
      assert.equal(hash.evidence,sha(task.evidence));
      assert.match(hash.answer,/^[a-f0-9]{64}$/);
    }else{
      assert.equal(hash.kind,'investigation-v1');
      assert.equal(task.mode,hash.kind);
      assert.equal(hash.answer,undefined);
    }
    assert.ok(task.fields.every(f=>!('value' in f)));
    const path='data/'+id+'/data.json';
    if(!existsSync(path)) continue;
    const text=readFileSync(path,'utf8');
    assert.ok(check(text,id));
    assert.equal(check(text+'\n',id),false);
    const doc=JSON.parse(text);
    const k=Object.keys(doc.values).find(name=>typeof doc.values[name]==='number')??Object.keys(doc.values)[0];
    if(task.mode){doc.extra=true;assert.equal(check(JSON.stringify(doc)+'\n',id),false);continue}
    doc.values[k]=typeof doc.values[k]==='number'?doc.values[k]+1:'changed';
    assert.equal(check(JSON.stringify(doc)+'\n',id),false);
  }
});
