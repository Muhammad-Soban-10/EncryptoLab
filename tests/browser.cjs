const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const password='Example only / never reuse!';
(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'});
  try {
    const p=await browser.newPage({viewport:{width:1440,height:940},acceptDownloads:true});
    p.setDefaultTimeout(8500);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    p.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url());});
    const clip=async name=>{
      if(process.env.SHOTS)await p.screenshot({path:path.join(process.env.SHOTS,name+'.png'),fullPage:true});
    };
    const click=id=>p.locator('#'+id).click();
    const fill=(id,s)=>p.fill('#'+id,s);
    const put=(id,name,buffer)=>p.setInputFiles('#'+id,{name,mimeType:'application/octet-stream',buffer});
    const change=id=>click('nav-'+id);
    const mode=i=>click('mode-'+i);
    const pass=async(create=false)=>{await fill('password',password);if(create)await fill('confirm',password);};
    const run=async pattern=>{
      await click('run');
      const seen=p.locator('#error:visible,#output:visible');
      await seen.waitFor();
      assert.match(await seen.innerText(),pattern);
    };
    const download=async name=>{
      const waiting=p.waitForEvent('download');
      await p.locator('#output').getByRole('button',{name,exact:true}).click();
      const d=await waiting;
      return {name:d.suggestedFilename(),data:fs.readFileSync(await d.path())};
    };
    await p.goto(pathToFileURL(path.join(root,'EncryptoLab.html')).href);
    await p.locator('#run').waitFor();
    await p.waitForFunction(()=>document.querySelector('.art svg')!==null);
    await clip('workspace');
    const bytes=Buffer.from('89504e470d0a1a0a00010200ff','hex');
    await put('source','ورک.png',bytes);
    await pass(true);await fill('confirm','Different password');
    await run(/do not match/);
    await fill('confirm',password);await run(/File encrypted/);
    const pkg=await download('Download .elab');
    assert(!pkg.name.includes('ورک'));
    await mode(1);await put('source',pkg.name,pkg.data);await fill('password','Incorrect password!');
    await run(/Authentication failed/);
    await pass();await run(/File authenticated/);
    const file=await download('Download original');
    assert.deepEqual(file.data,bytes);assert.equal(file.name,'ورک.png');
    await mode(0);
    await p.getByRole('button',{name:'Generate',exact:true}).click();
    assert.equal((await p.inputValue('#password')).length,24);
    await put('source','empty.dat',Buffer.alloc(0));await run(/confirmation box/);
    await p.check('#saved');await run(/File encrypted/);await click('reset');
    assert.equal(await p.inputValue('#password'),'');
    console.log('PASS file, image bytes, empty file, password confirmation, wrong password, generator and reset');
    await change('text');const note='سلام · Hello 🔐\nLine two  ';
    await fill('message',note);await pass(true);await run(/Message encrypted/);
    const armored=await p.inputValue('#result');
    assert.match(armored,/^EL2\./);
    await mode(1);await fill('message',armored);await pass();await run(/Message authenticated/);
    assert.equal(await p.inputValue('#result'),note);
    await fill('message','bad');assert(await p.isHidden('#output'));await run(/not a supported/);
    await change('sign');await pass(true);await run(/Key pair ready/);
    const fingerprint=await p.innerText('#fingerprint');
    const priv=await download('Private key'),pub=await download('Public key');
    await mode(1);await put('source','demo.txt',bytes);await put('private',priv.name,priv.data);
    await pass();await run(/File signed/);const sig=await download('Download signature');
    await mode(2);await put('source','demo.txt',bytes);await put('public',pub.name,pub.data);
    await put('signature',sig.name,sig.data);await run(/Signature verified/);
    assert.equal(await p.innerText('#fingerprint'),fingerprint);
    await clip('signature');
    await put('source','changed.txt',Buffer.from('changed'));await run(/Invalid signature/);
    console.log('PASS text, key download and re-import, detached signatures and changed input');
    await change('hash');await put('source','notes.dat',bytes);
    const expected=crypto.createHash('sha256').update(bytes).digest('hex');
    await fill('expected',expected.toUpperCase());await run(/Checksums match/);
    await fill('expected','0'.repeat(64));await run(/mismatch/);
    await change('lab');await run(/Encoded text/);
    assert.equal(await p.inputValue('#result'),'Khoor, Zruog!');
    await p.selectOption('#cipher','Atbash');await run(/Encoded text/);
    assert.equal(await p.inputValue('#result'),'Svool, Dliow!');
    await change('file');await click('guide');await click('dismiss');
    await click('credits');assert.match(await p.innerText('#dialogBody'),/Muhammad Soban/);await click('dismiss');
    for(const width of [1280,1024,901,768,390,320]){
      await p.setViewportSize({width,height:844});
      if(width===390){await p.mouse.move(1,1);await clip('mobile');}
      for(const id of ['file','text','sign','hash','lab']){
        await change(id);
        assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),id+' width '+width);
      }
      await change('file');
    }
    assert.deepEqual(errors,[]);
    console.log('PASS digests, classical tools, guide, 30 responsive checks and no external requests');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
