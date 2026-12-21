'use strict';
// All cryptographic primitives are provided by Web Crypto. No remote key service.
const EL = (() => {
  const subtle = globalThis.crypto?.subtle;
  const LIMIT = 64 * 1024 * 1024;
  const TEXT_LIMIT = 256 * 1024;
  const ROUNDS = 600000;
  const utf8 = new TextEncoder();
  const encode = s => utf8.encode(s);
  const decode = b => new TextDecoder('utf-8', {fatal:true,ignoreBOM:true}).decode(b);
  const bytes = n => crypto.getRandomValues(new Uint8Array(n));
  const MAGIC = encode('ELB2');
  const kinds = ['file','message','key'];
  const invalid = 'This is not a supported EncryptoLab 2.0 package.';
  const auth = 'Authentication failed. Check the password and make sure the package is unchanged.';
  const hex = a => Array.from(a,x=>x.toString(16).padStart(2,'0')).join('');
  const EC = {name:'ECDSA',namedCurve:'P-256'};
  const SIGN = {name:'ECDSA',hash:'SHA-256'};
  function join(...parts) {
    const out=new Uint8Array(parts.reduce((n,b)=>n+b.length,0));
    let pos=0;
    for(const part of parts){out.set(part,pos);pos+=part.length;}
    return out;
  }
  function password() {
    const abc='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    return Array.from(bytes(24),b=>abc[b&63]).join('');
  }
  function checkPassword(p) {
    if ([...p].length < 12 || encode(p).length > 1024 || !p.trim()) {
      throw Error('Use at least 12 characters and at most 1,024 UTF-8 bytes.');
    }
  }
  async function derive(p,salt,usage) {
    checkPassword(p);
    const material=await subtle.importKey('raw',encode(p),'PBKDF2',false,['deriveKey']);
    return subtle.deriveKey({name:'PBKDF2',salt,iterations:ROUNDS,hash:'SHA-256'},
      material,{name:'AES-GCM',length:256},false,[usage]);
  }
  function validName(name) {
    return name && encode(name).length<=1024 && !/[\\/:*?"<>|\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(name)
      && !/[. ]$/.test(name) && !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(name);
  }
  async function seal(data,p,kind='file',name='') {
    if (!kinds.includes(kind) || (kind==='file' ? !validName(name) : name!=='')) {
      throw Error('Use a portable filename without directory separators, reserved names or special characters.');
    }
    if (data.length>(kind==='message'?TEXT_LIMIT:kind==='key'?4096:LIMIT)) throw Error('Input exceeds the size limit.');
    const salt=bytes(16), iv=bytes(12);
    const header=join(MAGIC,Uint8Array.of(kinds.indexOf(kind)),salt,iv);
    const filename=encode(name);
    const plain=join(Uint8Array.of(filename.length>>8, filename.length & 255),filename,data);
    try {
      const key=await derive(p,salt,'encrypt');
      const encrypted=await subtle.encrypt({name:'AES-GCM',iv,additionalData:header,tagLength:128},key,plain);
      return join(header,new Uint8Array(encrypted));
    } finally { plain.fill(0); }
  }
  async function open(data,p,kind='file') {
    const max=kind==='file'?LIMIT+1024:kind==='message'?TEXT_LIMIT:4096;
    if (data.length<51 || data.length>max+51 || !MAGIC.every((b,i)=>data[i]===b)) throw Error(invalid);
    if(!kinds.includes(kind)||kinds[data[4]]!==kind) throw Error('Choose a '+kind+' package for this tool.');
    const key=await derive(p,data.subarray(5,21),'decrypt');
    let plain;
    try {
      plain=new Uint8Array(await subtle.decrypt({name:'AES-GCM',iv:data.subarray(21,33),
        additionalData:data.subarray(0,33),tagLength:128},key,data.subarray(33)));
    } catch {throw Error(auth);}
    try {
      const n=plain[0]*256+plain[1];
      if(n>1024 || n+2>plain.length || (kind!=='file' && n)) throw Error(invalid);
      const name=decode(plain.subarray(2,n+2));
      if(kind==='file' && (!validName(name)||plain.length-2-n>LIMIT)) throw Error(invalid);
      return {name,data:plain.slice(n+2)};
    } finally { plain.fill(0); }
  }
  function armor(data) {
    let raw='';
    for(let i=0;i<data.length;i+=8192) raw+=String.fromCharCode(...data.subarray(i,i+8192));
    return 'EL2.'+btoa(raw);
  }
  function unarmor(s) {
    const text=s.trim();
    if (text.length>350000 || !/^EL2\.[A-Za-z0-9+/]+={0,2}$/.test(text)) throw Error(invalid);
    try { return Uint8Array.from(atob(text.slice(4)),c=>c.charCodeAt(0)); }
    catch {throw Error(invalid);}
  }
  async function digest(data,algo='SHA-256') {
    if(!['SHA-256','SHA-384','SHA-512'].includes(algo))throw Error('Unsupported checksum.');
    return hex(new Uint8Array(await subtle.digest(algo,data)));
  }
  async function keypair(p) {
    checkPassword(p);
    const keys=await subtle.generateKey(EC,true,['sign','verify']);
    const pub=new Uint8Array(await subtle.exportKey('spki',keys.publicKey));
    const raw=new Uint8Array(await subtle.exportKey('pkcs8',keys.privateKey));
    try {return {pub,priv:await seal(raw,p,'key'),fingerprint:await digest(pub)};}
    finally {raw.fill(0);}
  }
  async function sign(data,priv,p) {
    const {data:raw}=await open(priv,p,'key');
    try {
      const key=await subtle.importKey('pkcs8',raw,EC,false,['sign']);
      return new Uint8Array(await subtle.sign(SIGN,key,data));
    } finally {raw.fill(0);}
  }
  async function verify(data,pub,sig) {
    if(sig.length!==64) throw Error('Choose a 64-byte EncryptoLab signature.');
    const key=await subtle.importKey('spki',pub,EC,false,['verify']);
    return subtle.verify(SIGN,key,sig,data);
  }
  // Classroom transforms are intentionally separate from the authenticated package format.
  function lesson(s,method,key,inverse=false) {
    if(method==='Caesar' && !/^(?:[1-9]|1[0-9]|2[0-5])$/.test(key)) throw Error('Choose a shift from 1 to 25.');
    if(method==='Vigenère' && !/^[a-z]+$/i.test(key)) throw Error('Enter a keyword using A–Z.');
    let index=0;
    return s.replace(/[A-Za-z]/g,c=>{
      const base=c>='a'?97:65, x=c.charCodeAt(0)-base;
      let step=method==='ROT13'?13:Number(key);
      if(method==='Vigenère')step=key.toUpperCase().charCodeAt(index++%key.length)-65;
      const result=method==='Atbash'?25-x:(x+(inverse?-step:step)+26)%26;
      return String.fromCharCode(base+result);
    });
  }
  return {LIMIT,TEXT_LIMIT,ROUNDS,encode,decode,password,checkPassword,validName,seal,open,
    armor,unarmor,digest,keypair,sign,verify,lesson};
})();
if(typeof module!=='undefined') module.exports=EL;
