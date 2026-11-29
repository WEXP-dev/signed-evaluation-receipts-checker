import test from 'node:test';
import assert from 'node:assert/strict';
import { createPrivateKey, createPublicKey, sign } from 'node:crypto';
import { parseObject, canonical, FormatError, MAX_BYTES, MAX_DEPTH } from '../src/json.mjs';
import { compareDecimals, TYPE, verify, pae } from '../src/verify.mjs';
import { signatureFailure } from '../src/ed25519.mjs';

// Local, publicly reproducible test-only key. The production module cannot sign.
const seed = Buffer.from('strict receiver test fixture key!', 'ascii').subarray(0,32);
const priv = createPrivateKey({key: Buffer.concat([
  Buffer.from('302e020100300506032b657004220420','hex'), seed]), format:'der', type:'pkcs8'});
const key = createPublicKey(priv).export({format:'der',type:'spki'}).subarray(-32);
const digest = 'sha256:' + '3c'.repeat(32);
const payload = {schema:'https://signed-evidence.org/eval-receipt/v1', suite:'測試', suite_version:'a',
  metric:'é', comparator:'>', threshold:'7.10000000000000000000001', score:'7.10000000000000000000002',
  passed:true, n:1, model_id_commit:digest, dataset_id_commit:digest, commit_alg:'sha256-salted-v1',
  timestamp:'0000-02-29T23:59:59Z'};

function envelope(body, withKey = true) {
  const signature = {alg:'ed25519', sig:sign(null, pae(body), priv).toString('base64')};
  if (withKey) signature.key = key.toString('base64');
  return {schema:TYPE, payload_b64:body.toString('base64'), signature};
}
const raw = text => Buffer.from(text);
const asJSON = v => raw(JSON.stringify(v));
const receipt = p => asJSON(envelope(raw(canonical(p))));
const outcome = (bytes, s) => assert.deepEqual(verify(bytes,key), {verdict:'FAIL',step:s});

test('locally signed receipt with optional digest, exact decimal, year zero and Unicode', () => {
  assert.deepEqual(verify(receipt({...payload,criteria_digest:digest}),key), {verdict:'PASS',step:null});
});
test('negative issuer result is a valid signed receipt without a hint', () => {
  const env = envelope(raw(canonical({...payload,comparator:'<',passed:false})),false);
  assert.equal(verify(raw('\n'+JSON.stringify(env)+'\r\n'),key).verdict, 'PASS');
});
test('input errors precede parsing, receiver resources have a separate outcome', () => {
  for (const n of [0,31,33]) assert.deepEqual(verify(raw('{'),Buffer.alloc(n)), {verdict:'INPUT_ERROR',step:null});
  for (const bytes of [Buffer.alloc(MAX_BYTES+1),raw('{"a":'+'['.repeat(MAX_DEPTH)+'0'+']'.repeat(MAX_DEPTH)+'}')])
    assert.deepEqual(verify(bytes,key), {verdict:'RESOURCE_LIMIT',step:null});
});
test('I-JSON rejects duplicate decoded names, noncharacters, surrogates, invalid syntax and BOM', () => {
  for (const s of ['{"a":{"X":0,"\\u0058":1}}','{"\\uFFFF":0}','{"a":"\\udbff\\udfff"}',
    '{"a":"\\udc01"}','{"a":"\\uFDD0"}','{"a":NaN}','{"a":01}','{"a":[1,]}','\ufeff{}','{}\v'])
    assert.throws(()=>parseObject(raw(s)),FormatError);
  assert.throws(()=>parseObject(Buffer.from([0x7b,0xff,0x7d])), FormatError);
  const ok = parseObject(raw('{"__proto__":"ok","a":"\\ud83d\\ude04"}'));
  assert.equal(ok.__proto__,'ok'); assert.equal(ok.a,'😄');
});
test('JCS handles UTF-16 member order, numerical keys, nested arrays, binary64 and escaping', () => {
  const s = '{"2":-0,"10":[1.0,1e+30],"\\ue000":0,"\\ud800\\udc00":"\\u0001"}';
  assert.equal(canonical(parseObject(raw(s))), '{"10":[1,1e+30],"2":0,"𐀀":"\\u0001","":0}');
  assert.throws(()=>canonical(parseObject(raw('{"n":1e999}'))),FormatError);
});
test('outer numbers at the field step, envelope shape at step 1', () => {
  const env = envelope(raw('{}'));
  outcome(asJSON({...env,extension:1}),1);
  outcome(raw(JSON.stringify(env).replace(JSON.stringify(TYPE),'1e999')),2);
  outcome(asJSON({...env,payload_b64:'Zh=='}),3);
});
test('payload wire errors at step 4; valid noncanonical input and overflow at step 5', () => {
  for (const [s,step] of [['{"a":1,"a":2}',4],['[]',4],['{"k":1} ',5],['{"n":1e999}',5],
    ['{"n":1e0}',5],['{"n":9007199254740993}',5],['{}',6]])
    outcome(asJSON(envelope(raw(s))),step);
});
test('Table 1 and digest pattern have distinct steps', () => {
  for (const patch of [{n:true},{n:0},{n:2**53},{suite:''},{score:'٢'},{threshold:'-00.0'},
    {timestamp:'1900-02-29T00:00:00Z'},{timestamp:'0000-02-29T23:59:60Z'},{criteria_digest:null}])
    outcome(receipt({...payload,...patch}),6);
  for (const patch of [{model_id_commit:'x'},{criteria_digest:digest.toUpperCase()}])
    outcome(receipt({...payload,...patch}),7);
  outcome(receipt({...payload,passed:false}),8);
});
test('comparison treats zero and insignificant decimals exactly', () => {
  for (const [a,b,r] of [['-0.000','0',0],['-2','-10',1],['0.0901','0.1',-1],
    ['4.000','4',0],['-9.8','-9.81',1],['1.'+'0'.repeat(2000)+'1','1',1]])
    assert.equal(compareDecimals(a,b),r);
});
test('algorithm, base64, optional external key consistency, and individual equation', () => {
  const env = envelope(raw(canonical(payload)));
  outcome(asJSON({...env,signature:{...env.signature,alg:'other',key:false}}),9);
  outcome(asJSON({...env,signature:{...env.signature,sig:'***'}}),9);
  outcome(asJSON({...env,signature:{...env.signature,key:null}}),10);
  const otherMessage = raw(canonical({...payload,suite:'suite B'}));
  const changed = {...env,payload_b64:otherMessage.toString('base64')};
  assert.deepEqual(verify(asJSON(changed),key),{verdict:'FAIL',step:11,rule:4});
});
test('PAE lengths count bytes and use the fixed type', () => {
  const body = raw('🫐');
  assert.equal(pae(body).toString(), 'DSSEv1 49 application/vnd.signed-evidence.eval-receipt+json 4 🫐');
});
test('decoding both points precedes order checks; neutral and scalar cases', () => {
  const neutral = Buffer.alloc(32); neutral[0] = 1;
  const invalid = Buffer.alloc(32,255);
  const sig = sign(null, raw('profile'), priv);
  const tail = sig.subarray(32);
  assert.deepEqual(signatureFailure(invalid,Buffer.concat([invalid,tail]),raw('profile')),{rule:1,point:'key'});
  assert.deepEqual(signatureFailure(neutral,Buffer.concat([invalid,tail]),raw('profile')),{rule:1,point:'R'});
  assert.deepEqual(signatureFailure(neutral,Buffer.concat([neutral,tail]),raw('profile')),{rule:2,point:'key'});
  assert.deepEqual(signatureFailure(key,Buffer.concat([neutral,tail]),raw('profile')),{rule:2,point:'R'});
  assert.deepEqual(signatureFailure(key,Buffer.concat([sig.subarray(0,32),invalid]),raw('profile')),{rule:3});
  assert.equal(signatureFailure(key,sig,raw('profile')),null);
});
