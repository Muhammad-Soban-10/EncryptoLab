const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createHash,createPublicKey,verify}=require('node:crypto');
const EL=require('../app/core.js');
const p='Fictional password 123';
const text=EL.encode('Mixed UTF-8 — اردو — 👋');

test('round trip preserves Unicode filename and binary content, including zero bytes',async()=>{
  const data=Uint8Array.from({length:16384},(_,i)=>i%256);
  const encrypted=await EL.seal(data,p,'file','تصویر.png');
  assert(!Buffer.from(encrypted).includes('تصویر.png'));
  const actual=await EL.open(encrypted,p);
  assert.equal(actual.name,'تصویر.png');assert.deepEqual(actual.data,data);
  const empty=await EL.seal(new Uint8Array(),p,'file','empty.txt');
  assert.equal((await EL.open(empty,p)).data.length,0);
});
test('different random parameters, authenticated data and wrong password rejection',async()=>{
  const a=await EL.seal(text,p,'message'), b=await EL.seal(text,p,'message');
  assert.notDeepEqual(a.slice(5,21),b.slice(5,21));
  assert.notDeepEqual(a.slice(21,33),b.slice(21,33));
  for (const i of [5,22,35,a.length-1]) {
    const copy=a.slice();copy[i]^=1;
    await assert.rejects(EL.open(copy,p,'message'),/Authentication failed/);
  }
  await assert.rejects(EL.open(a,p+'X','message'),/Authentication failed/);
  await assert.rejects(EL.open(a,p,'file'),/file package/);
  await assert.rejects(EL.open(a.slice(0,14),p,'message'),/not a supported/);
});
test('message armoring preserves text and rejects malformed inputs',async()=>{
  const x=EL.encode('\uFEFF\u0000آزادی 👋\n');
  const result=await EL.open(EL.unarmor(EL.armor(await EL.seal(x,p,'message'))),p,'message');
  assert.deepEqual(x,result.data);assert.equal(EL.decode(x),'\uFEFF\u0000آزادی 👋\n');
  for(const bad of ['','test','EL2.??','EL2.x'])assert.throws(()=>EL.unarmor(bad));
});
test('size and password limits are enforced',async()=>{
  await assert.rejects(EL.seal(text,'tiny','message'));
  await assert.rejects(EL.seal(text,' '.repeat(20),'message'));
  await assert.rejects(EL.seal(new Uint8Array(EL.TEXT_LIMIT+1),p,'message'),/size limit/);
  await assert.rejects(EL.seal({length:EL.LIMIT+1},p,'file','x'),/size limit/);
  assert.match(EL.password(),/^[a-zA-Z0-9_-]{24}$/);
});
test('portable file names exclude paths, controls and reserved names',()=>{
  for (const bad of ['','a/../b','x\\y','aux.txt','a.','b ','\u202e.exe','a'.repeat(1025)])assert(!EL.validName(bad));
  assert(EL.validName('notes (2).txt'));
});
test('ECDSA detached signatures interoperate with the Node verifier',async()=>{
  const pair=await EL.keypair(p);
  const sig=await EL.sign(text,pair.priv,p);
  const key=createPublicKey({key:Buffer.from(pair.pub),format:'der',type:'spki'});
  assert.equal(sig.length,64);
  assert(verify('sha256',text,{key,dsaEncoding:'ieee-p1363'},sig));
  assert(await EL.verify(text,pair.pub,sig));
  assert(!await EL.verify(text.slice(1),pair.pub,sig));
  const other=await EL.keypair(p);
  assert(!await EL.verify(text,other.pub,sig));
  await assert.rejects(EL.sign(text,pair.priv,'An incorrect password'));
  await assert.rejects(EL.verify(text,pair.pub,sig.slice(1)));
});
test('all three digest sizes agree with Node',async()=>{
  for(const bits of [256,384,512]){
    assert.equal(await EL.digest(text,'SHA-'+bits),createHash('sha'+bits).update(text).digest('hex'));
  }
});
test('teaching mode preserves case, non-Latin text and punctuation',()=>{
  for(const [method,key] of [['Caesar','17'],['ROT13',''],['Atbash',''],['Vigenère','orbit']]){
    const s='Hello, دنیا! 12';
    assert.equal(EL.lesson(EL.lesson(s,method,key),method,key,true),s);
  }
  assert.equal(EL.lesson('ATTACKATDAWN','Vigenère','LEMON'),'LXFOPVEFRNHR');
});
