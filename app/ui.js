'use strict';
const $=id=>document.getElementById(id);
const el=(tag,css='',value)=>{
  const n=document.createElement(tag);
  if(css)n.className=css;
  if(value!==undefined)n.textContent=value;
  return n;
};
function icon(id){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const use=document.createElementNS(svg.namespaceURI,'use');
  use.setAttribute('href','#'+id);svg.append(use);svg.setAttribute('aria-hidden','true');
  return svg;
}
function button(title,svg,click,css=''){
  const b=el('button',css);b.type='button';
  if(svg)b.append(icon(svg));
  b.append(el('span','',title));b.onclick=click;
  return b;
}
function dataSize(n){
  return n>=1048576?(n/1048576).toFixed(2)+' MiB':n>=1024?(n/1024).toFixed(1)+' KiB':n+' bytes';
}
const pages={
  file:['File vault','Files','Encrypt or restore files and images without uploading them.',['Encrypt','Decrypt']],
  text:['Secure text','Text','Turn a private message into a shareable encrypted block.',['Encrypt','Decrypt']],
  sign:['Digital signatures','Sign','Sign a file or check its signature with a trusted public key.',['Create keys','Sign','Verify']],
  hash:['Checksums','Hash','Calculate a file digest and compare it with an expected value.',[]],
  lab:['Cipher lab','Lab','Explore historical ciphers with a message and a known key.',['Encode','Decode']]
};
let page='file', mode=0, session=0, busy=false;
let files={}, generated=false;
const form=$('form'), output=$('output');
function explainer(title,body,fields,note){
  const list=el('dl');
  for(const [k,v] of fields){
    const row=el('div');row.append(el('dt','',k),el('dd','',v));list.append(row);
  }
  $('details').replaceChildren(el('h2','',title),el('p','',body),list,el('p','note',note));
}
function describe(){
  if(page==='file'||page==='text'){
    explainer('How it works','A fresh salt and nonce make each encrypted copy different. Authentication checks for changes before revealing the content.',
      [['Encryption','AES-256-GCM'],['Key derivation','PBKDF2-SHA-256'],['Iterations','600,000'],['Tag length','128 bits']],
      mode?'Only EncryptoLab 2.0 packages work here. Keep the original app for older files.':'Keep your password somewhere safe. There is no reset or recovery service.');
  }else if(page==='sign'){
    explainer('Signing identity','Your private key signs the file. A recipient can check the original bytes with your public key and the detached signature.',
      [['Algorithm','ECDSA'],['Curve','P-256'],['Digest','SHA-256'],['Signature','64 bytes']],
      'Check the public key fingerprint with the signer over a trusted channel. A signature does not hide the file.');
  }else if(page==='hash'){
    explainer('Integrity check','A checksum lets you compare a file with an independently obtained digest without sharing its contents.',
      [['Input','One file'],['Encoding','Hexadecimal'],['Processing','Local']],
      'Use a checksum from a trusted source. A match alone cannot identify the publisher.');
  }else{
    explainer('Learning mode','These historical transformations work on letters A–Z. Spaces, punctuation and all other characters stay in place.',
      [['Methods','4'],['Letter case','Preserved'],['Input','Plain text']],
      'Use these examples for learning only. Protect private messages with Secure text.');
  }
}
function invalidate(){
  output.hidden=true;output.className='';output.replaceChildren();
  $('error').hidden=true;$('error').textContent='';
}
function field(id,name,kind='text',hint=''){
  const wrap=el('div','field'), top=el('div','fieldtop'), label=el('label','',name);
  label.htmlFor=id;top.append(label);
  const input=el(['textarea','select'].includes(kind)?kind:'input');
  input.id=id;
  if(input.tagName==='INPUT')input.type=kind;
  input.spellcheck=false;
  input.autocomplete='off';
  wrap.append(top,input);
  if(hint)wrap.append(el('p','hint',hint));
  form.append(wrap);
  return {wrap,top,input};
}
function choices(id,name,values){
  const {input}=field(id,name,'select');
  values.forEach(v=>input.append(el('option','',v)));
  return input;
}
function pick(id,title,compact=false,max=EL.LIMIT,subtitle='Any format · Up to 64 MiB'){
  const inp=el('input'); inp.type='file'; inp.hidden=true;inp.id=id;
  const drop=button('',null,()=>inp.click(),'drop'+(compact?' compact':''));
  drop.id='pick-'+id;
  function paint(f){
    const stamp=el('span','uploadMark');stamp.append(icon(f?'check':'upload'));
    drop.replaceChildren(stamp,el('strong','',f?f.name:title),el('small','',f?dataSize(f.size)+' · '+title:subtitle));
    if(!compact)drop.append(el('span','browse',f?'Choose another file':'Browse files'));
  }
  function choose(list){
    if(busy || !list.length)return;
    invalidate();
    const f=list[0];
    if(list.length!==1 || f.size>max){
      delete files[id];paint(null);
      return fail(list.length!==1?'Choose one file at a time.':'This selection exceeds '+dataSize(max)+'.');
    }
    files[id]=f;paint(f);
  }
  inp.onchange=()=>{choose(inp.files);inp.value='';};
  drop.ondragover=e=>{e.preventDefault();drop.classList.add('over');};
  drop.ondragleave=()=>drop.classList.remove('over');
  drop.ondrop=e=>{e.preventDefault();drop.classList.remove('over');choose(e.dataTransfer.files);};
  paint(null);form.append(inp,drop);
}
async function copy(text,b){
  try{
    await navigator.clipboard.writeText(text);
    b.title='Copied';b.replaceChildren(icon('check'),el('span','','Copied'));
    if(b.classList.contains('copy'))b.replaceChildren(icon('check'));
  }catch {fail('Clipboard unavailable. Select and copy the value manually.');}
}
function passwordInput(create){
  const {input,top,wrap}=field('password','Password','password');
  input.autocomplete=create?'new-password':'off';
  input.placeholder=create?'At least 12 characters':'Enter the original password';
  const holder=el('div','password');input.replaceWith(holder);
  const eye=button('','eye',()=>{
    const hide=input.type==='text';
    input.type=hide?'password':'text';
    eye.setAttribute('aria-label',hide?'Show password':'Hide password');
    eye.setAttribute('aria-pressed',String(!hide));
  });
  eye.setAttribute('aria-label','Show password');eye.setAttribute('aria-pressed','false');
  holder.append(input,eye);
  if(!create)return;
  const clip=button('','copy',()=>copy(input.value,clip),'copy');clip.hidden=true;
  clip.setAttribute('aria-label','Copy generated password');holder.append(clip);
  const confirm=field('confirm','Confirm password','password');
  confirm.input.autocomplete='new-password';confirm.input.placeholder='Repeat the password';
  const ack=el('label','notice'), check=el('input');
  check.type='checkbox';check.id='saved';ack.hidden=true;
  ack.append(check,el('span','','I saved this generated password separately. Clearing this page removes it.'));
  wrap.append(ack);
  top.append(button('Generate','dice',()=>{
    invalidate();generated=true;input.value=EL.password();clip.hidden=false;
    clip.replaceChildren(icon('copy'));clip.title='Copy generated password';
    if(input.type==='password')eye.click();
    confirm.input.value='';confirm.wrap.hidden=true;ack.hidden=false;check.checked=false;
  },'minor'));
  input.addEventListener('input',()=>{
    if(!generated)return;
    generated=false;clip.hidden=true;ack.hidden=true;check.checked=false;confirm.wrap.hidden=false;
  });
}
function getPassword(create){
  const p=$('password').value;
  EL.checkPassword(p);
  if(create && generated && !$('saved').checked)throw Error('Save your generated password and tick the confirmation box.');
  if(create && !generated && $('confirm').value!==p)throw Error('The passwords do not match.');
  return p;
}
function render(next=page,tab=0){
  session++;busy=false;page=next;mode=tab;files={};generated=false;invalidate();
  form.replaceChildren();$('switches').replaceChildren();
  const [name,short,lead,modes]=pages[page];
  $('crumb').textContent=name;
  for(const n of $('nav').children){
    if(n.id==='nav-'+page)n.setAttribute('aria-current','page');else n.removeAttribute('aria-current');
  }
  $('intro').replaceChildren(el('h1','',name),el('p','',lead));describe();
  modes.forEach((label,i)=>{
    const b=button(label,page==='sign'?['key','sign','shield'][i]:page==='lab'?null:i?'unlock':'lock',()=>{if(i!==mode)render(page,i);});
    b.id='mode-'+i;b.setAttribute('aria-pressed',String(i===mode));$('switches').append(b);
  });
  let action, symbol;
  if(page==='file'){
    pick('source',mode?'Drop an .elab file here':'Drop a file or image here',false,EL.LIMIT+(mode?1075:0),mode?'EncryptoLab 2.0 · Encrypted file':'Any format · Up to 64 MiB');
    passwordInput(!mode);
    action=mode?'Decrypt file':'Encrypt file';symbol=mode?'unlock':'lock';
  }else if(page==='text'){
    const {input}=field('message',mode?'Encrypted message':'Your message','textarea',mode?'Paste the complete EL2. block.':'Up to 256 KiB of UTF-8 text.');
    input.rows=5;input.placeholder=mode?'EL2.…':'Type or paste your message here…';
    input.maxLength=mode?350000:262144;
    passwordInput(!mode);
    action=mode?'Decrypt message':'Encrypt message';symbol=mode?'unlock':'lock';
  }else if(page==='sign'){
    if(mode===0){
      form.append(el('h2','','Create a signing key pair'),el('p','','Download both keys. Keep the password-protected private key to yourself and share only the public key.'));
      passwordInput(true);action='Create key pair';symbol='key';
    }else{
      pick('source','Select the original file',true);
      if(mode===1){
        pick('private','Choose private key',true,4147,'Encrypted .elkey file');
        passwordInput(false);action='Sign file';symbol='sign';
      }else{
        pick('public','Choose public key',true,512,'Public .elpub file');
        pick('signature','Choose signature',true,64,'Detached .elsig file');
        action='Verify signature';symbol='shield';
      }
    }
  }else if(page==='hash'){
    pick('source','Drop a file here');
    choices('algorithm','Algorithm',['SHA-256','SHA-384','SHA-512']);
    field('expected','Expected checksum (optional)').input.placeholder='Paste hexadecimal digest to compare';
    action='Calculate checksum';symbol='hash';
  }else{
    const choice=choices('cipher','Cipher',['Caesar','Vigenère','Atbash','ROT13']);
    const key=field('lessonKey','Shift');
    function configure(){
      key.wrap.hidden=['Atbash','ROT13'].includes(choice.value);
      key.top.firstChild.textContent=choice.value==='Caesar'?'Shift (1–25)':'Keyword (A–Z)';
      key.input.value=choice.value==='Caesar'?'3':'ORBIT';
    }
    choice.onchange=configure;configure();
    const input=field('lesson','Message','textarea').input;input.rows=4;input.maxLength=20000;
    input.value=mode?'Khoor, Zruog!':'Hello, World!';
    action=mode?'Decode message':'Encode message';symbol='lab';
  }
  const run=button(action,symbol,null,'action');run.id='run';run.type='submit';form.append(run);
  if(!crypto?.subtle || !window.isSecureContext){
    run.disabled=true;fail('Web Crypto is unavailable. Open the downloaded HTML directly in a current Chrome or Edge browser.');
  }
}
function fail(message){
  invalidate();$('error').textContent=message;$('error').hidden=false;
}
function save(label,name,data){
  const b=button(label,'download',()=>{
    const a=el('a');a.href=URL.createObjectURL(new Blob([data],{type:'application/octet-stream'}));
    a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  },'secondary');
  return b;
}
function show(title,body,warn=false){
  output.hidden=false;output.className=warn?'warn':'';
  const h=el('h2');h.append(icon(warn?'close':'check'),el('span','',title));
  output.append(h,el('p','',body));
}
function textResult(text,label='Result'){
  const v=el('textarea','mono');v.id='result';v.readOnly=true;v.rows=4;v.value=text;v.setAttribute('aria-label',label);
  const b=button('Copy','copy',()=>copy(v.value,b),'secondary');
  const actions=el('div','between');actions.append(b,save('Save text','EncryptoLab-message.txt',EL.encode(text)));
  output.append(v,actions);
}
function fingerprint(s){
  const d=el('code','mono fingerprint',s);d.id='fingerprint';
  const b=button('Copy digest','copy',()=>copy(s,b),'minor');
  output.append(d,b);
}
async function read(id){
  const chosen=files[id];
  if(!chosen) throw Error('Missing input. '+$('pick-'+id).querySelector('strong').textContent+'.');
  return new Uint8Array(await chosen.arrayBuffer());
}
function freeze(on) {
  busy=on;
  for(const control of document.querySelectorAll('form button,form input,form textarea,form select,#switches button,nav button')) control.disabled=on;
  form.setAttribute('aria-busy',String(on));
}
async function run(e){
  e.preventDefault();
  if(busy)return;
  const ticket=session;
  function current(){if(ticket!==session)throw Error('Cleared');}
  invalidate();freeze(true);
  const submit=$('run'),old=submit.lastChild.textContent;
  submit.lastChild.textContent='Working…';
  try{
    if(page==='file'){
      const data=await read('source');current();
      const key=getPassword(!mode);
      if(mode===0){
        const encrypted=await EL.seal(data,key,'file',files.source.name);current();
        show('File encrypted','The original filename is protected inside the package. Your source file is unchanged.');
        output.append(save('Download .elab','EncryptoLab-'+EL.password().slice(0,8)+'.elab',encrypted));
      }else{
        const result=await EL.open(data,key);current();
        show('File authenticated',result.name+' · '+dataSize(result.data.length)+'. Only open files from trusted sources.');
        output.append(save('Download original',result.name,result.data));
      }
    }else if(page==='text'){
      const key=getPassword(!mode),text=$('message').value;
      if(!text)throw Error('Enter a message first.');
      const result=mode?EL.decode((await EL.open(EL.unarmor(text),key,'message')).data):
        EL.armor(await EL.seal(EL.encode(text),key,'message'));
      current();show(mode?'Message authenticated':'Message encrypted',mode?'The password and authentication tag were accepted.':'Share the full block. Send the password separately.');
      textResult(result);
    }else if(page==='sign'){
      if(!mode){
        const keys=await EL.keypair(getPassword(true));current();
        const tag=keys.fingerprint.slice(0,12);
        show('Key pair ready','Download both keys before switching tools. Public key fingerprint (SHA-256)');
        fingerprint(keys.fingerprint);
        const controls=el('div','between');
        controls.append(save('Private key',tag+'.elkey',keys.priv),save('Public key',tag+'.elpub',keys.pub));
        output.append(controls);
      }else if(mode===1){
        const [data,priv]=await Promise.all([read('source'),read('private')]);current();
        const sig=await EL.sign(data,priv,getPassword(false));current();
        show('File signed','Share the original file, detached signature and public key. Keep the private key secret.');
        output.append(save('Download signature','EncryptoLab.elsig',sig));
      }else{
        const [data,pub,sig]=await Promise.all([read('source'),read('public'),read('signature')]);current();
        const match=await EL.verify(data,pub,sig),fp=await EL.digest(pub);current();
        show(match?'Signature verified':'Invalid signature',match?'These bytes match this key and signature. Confirm the public key fingerprint with the signer.':'The signature does not match this file and public key.',!match);
        fingerprint(fp);
      }
    }else if(page==='hash'){
      const algo=$('algorithm').value,expected=$('expected').value.trim().toLowerCase();
      const n=Number(algo.slice(4))/4;
      if(expected && (!/^[a-f0-9]+$/.test(expected)||expected.length!==n))throw Error('Expected '+n+' hexadecimal characters for '+algo+'.');
      const digest=await EL.digest(await read('source'),algo);current();
      const mismatch=Boolean(expected && expected!==digest);
      show(!expected?'Checksum ready':mismatch?'Checksum mismatch':'Checksums match',algo+' · '+files.source.name,mismatch);
      fingerprint(digest);
    }else{
      const s=$('lesson').value;
      if(!s)throw Error('Enter a message first.');
      const result=EL.lesson(s,$('cipher').value,$('lessonKey').value,Boolean(mode));
      show(mode?'Decoded text':'Encoded text','Classroom demonstration only.');textResult(result);
    }
    current();
    output.focus({preventScroll:true});
    output.scrollIntoView({block:'nearest'});
  }catch(err){
    if(session===ticket){
      fail(err instanceof DOMException?'Unable to process this input. Confirm the selected files and format.':err.message);
      $('error').scrollIntoView({block:'nearest'});
    }
  }finally{
    if(session===ticket){freeze(false);submit.lastChild.textContent=old;}
  }
}
function guide(about){
  $('dialogTitle').textContent=about?'About EncryptoLab':'Quick guide';
  const body=$('dialogBody');body.replaceChildren();
  const rows=about?[
    ['EncryptoLab 2.0','A local cryptography workspace by Muhammad Soban.'],
    ['Local processing','This edition uses the Web Crypto API. No account, remote service or app storage is required.'],
    ['Scope','The package format is new in 2.0. It does not open earlier releases. This project has not had an independent security audit.']
  ]:[
    ['Protect a file','Select a document or image, enter a unique password and download the .elab package. Try restoring it before moving the original.'],
    ['Share a message','Use Secure text and send the EL2. block. Communicate the password using a separate trusted channel.'],
    ['Sign and verify','Save both keys. Sign with the private key. Verify with the same file, the public key and the .elsig signature. Confirm the fingerprint independently.'],
    ['Clear your workspace','Changing tools or pressing Clear discards unsaved form data. Clear does not remove downloads or clipboard contents.']
  ];
  for(const [title,text] of rows)body.append(el('h3','',title),el('p','',text));
  $('modal').showModal();
}
for(const [id,[name,short]] of Object.entries(pages)){
  const b=button(name,id,()=>{if(id!==page)render(id);});
  b.id='nav-'+id;b.dataset.short=short;b.setAttribute('aria-label',name);$('nav').append(b);
}
$('dismiss').onclick=()=>$('modal').close();
$('guide').onclick=()=>guide(false);
$('credits').onclick=()=>guide(true);
$('reset').onclick=()=>{render(page,mode);freeze(false);};
form.oninput=invalidate;form.onchange=e=>{if(e.target.type!=='file')invalidate();};
form.onsubmit=run;
for(const type of ['dragover','drop'])window.addEventListener(type,e=>e.preventDefault());
window.addEventListener('pagehide',()=>{render('file');freeze(false);});
render();
