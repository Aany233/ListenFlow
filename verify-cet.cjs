const {chromium}=require('playwright'),path=require('path'),assert=require('node:assert/strict')
;(async()=>{
const b=await chromium.launch({channel:'chrome',headless:true})
try{
const p=await b.newPage({viewport:{width:1240,height:800}});p.setDefaultTimeout(5000)
let errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
await p.addInitScript(()=>{
 window.chrome.webview={
 addEventListener:(n,cb)=>window.reply=cb,
 postMessage:({id,op,data})=>{
 let value=true
 if(op==='save')localStorage.db=data
 if(op==='load')value=localStorage.db
 if(op==='paperAudio'||op==='audio')value={file:'sample.wav',name:'试听测试.wav'}
 if(op==='paperText')value=['Conversation One','Conversation Two','Passage One','Passage Two','Recording One','Recording Two','Recording Three'].map((k,i)=>'听力原文 · '+k+'\nM: Please test a spoken sentence number '+i+'.\n原文中文译文\n翻译\n').join('\n')
 if(op==='packSave')window.exported=data
 if(op==='packOpen')value={file:'sample.wav',meta:window.exported}
 queueMicrotask(()=>reply({data:{id,value}}))
 }}
})
const loc=q=>p.locator(q).first(),click=(act,v='')=>loc('[data-act='+act+']'+(v!==''?'[data-val="'+v+'"]':'')).click(),val=f=>p.evaluate(f),snap=async n=>{if(process.env.SHOTS)await p.screenshot({path:path.join(process.env.SHOTS,n+'.png')})}
await p.goto(require('url').pathToFileURL(path.resolve('ui/index.html')).href)
await click('helpStart')
for(let i=0;i<7;i++){
 assert.equal(await val(()=>tour.index),i)
 if(i===2){await p.waitForFunction(()=>loaded);await click('play');await p.waitForTimeout(180);await click('rew')}
 if(i===4){await loc('[data-field=draft]').fill('My first line');await p.keyboard.press('Enter');assert.equal(await val(()=>task.lines.length),1)}
 if(i===5)await snap('walk')
 if(i===6)await click('collect')
 await click('helpNext')
}
assert(await val(()=>!tour&&!task&&db.words.length===0&&db.tasks.length===1&&!db.tasks[0].lines.length&&db.tasks[0].seconds===0))
await p.keyboard.press('F1');await click('helpKeys');await p.keyboard.press('Escape')
await click('helpMenu');await click('helpPage');await p.keyboard.press('Escape')
await p.keyboard.press('F1');await click('helpAbout')
assert.equal(await loc('#lfAddress').innerText(),'ande_yang@sjtu.edu.cn')
assert.equal(await loc('.creditSheet strong').innerText(),'Aany')
assert.equal(await loc('.lfCopyright').innerText(),'Copyright © 2026 Aany')
assert(await val(()=>dialog.scrollWidth===dialog.clientWidth))
await snap('about')
await val(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async s=>window.copied=s}}))
await click('helpCopy');assert.equal(await val(()=>window.copied),'ande_yang@sjtu.edu.cn')
await p.keyboard.press('Escape')
await click('nav','settings');await loc('main [data-act=helpAbout]').click()
await val(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:undefined}))
await click('helpCopy');assert.equal(await val(()=>window.getSelection().toString()),'ande_yang@sjtu.edu.cn')
await p.keyboard.press('Escape')
console.log('PASS author, contact, clipboard and manual copy fallback')
await click('nav','lib');await click('cetTab','cet')
assert.equal(await p.locator('.paperRow').count(),8)
await click('cetStar','202506-1');await click('cetTab','star')
assert.equal(await p.locator('.paperRow').count(),1)
await click('cetTab','cet');await snap('catalog')
await loc('#period').selectOption('202506')
assert.equal(await p.locator('.paperRow').count(),2)
await click('cetDetail','202506-1')
await click('helpHide')
assert.equal(await p.locator('.partRow').count(),7)
await click('cetLocal');await p.waitForSelector('.ctError')
assert(await val(()=>!record(selectedPaper).source))
await val(()=>CATALOG[0].times=[0,4,8,12,16,20,24])
await click('cetGet')
await p.waitForFunction(()=>record(selectedPaper).texts.every(Boolean))
assert.equal(await val(()=>record(selectedPaper).texts[6]),'Please test a spoken sentence number 6.')
await snap('paper')
for(let width of [840,1010,1360]){
 await p.setViewportSize({width,height:750})
 assert(await val(()=>main.scrollWidth<=main.clientWidth+2))
}
await click('cetPreview','1');await p.waitForFunction(()=>preview?.currentTime>4)
await click('cetPreview','1');assert(await val(()=>!preview))
await click('cetStart','1');await p.waitForFunction(()=>loaded)
assert(await val(()=>task.duration===4&&audio.currentTime===4))
await click('fwd');await click('play')
await p.waitForFunction(()=>audio.paused&&audio.currentTime>=7.95)
assert(await val(()=>audio.currentTime<8.1&&task.pos<=4))
await click('rew');await click('loop');await val(()=>seek(1.4));await click('loop');await click('play');await p.waitForTimeout(670)
assert(await val(()=>audio.currentTime>=4.98&&audio.currentTime<5.5))
await click('play');await click('loop');await click('step','2')
await loc('[data-field=draft]').fill('Test unsaved text')
await p.keyboard.press('F1');await click('helpStart');await click('helpNext');await click('helpFinish')
await p.waitForFunction(()=>loaded)
assert(await val(()=>task.draft==='Test unsaved text'&&task.part===1&&task.pos>0))
await click('cetBack')
await click('cetEdit','1');await loc('#startAt').fill('00:04.25');await loc('#endAt').fill('00:07.50');await loc('#partText').fill('I decided to write my own text.')
await loc('button[type=submit]').click()
await click('cetMore');await click('cetPackOut')
assert(await val(()=>!exported.includes('draft')&&!exported.includes('source')&&JSON.parse(exported).ranges[1][0]===4.25))
await click('cetList');p.once('dialog',d=>d.accept());await click('cetPackIn')
await p.waitForSelector('.partRow')
await click('cetStart','1');await p.waitForFunction(()=>loaded)
assert(await val(()=>task.duration===3.25&&task.original.startsWith('I decided')&&task.draft==='Test unsaved text'))
await click('step','3');await click('step','4');await p.waitForSelector('#diff')
await click('cetBack')
for(const n of [0,2,3,4,5,6]){
 await click('cetStart',String(n));await p.waitForFunction(()=>loaded)
 assert.equal(await val(()=>audio.currentTime),4*n)
 await click('cetBack')
}
assert(await val(()=>list().filter(t=>t.paper).length===7&&new Set(list().filter(t=>t.paper).map(t=>t.source)).size===1))
await val(()=>flush(true));await p.reload();await p.waitForFunction(()=>db&&db.guide3)
assert(await val(()=>!dialog.open&&db.papers['202506-1'].star&&list().length===8))
assert.deepEqual(errors,[])
console.log('PASS: tour isolation and resume, F1, favorites, filters, invalid recording, seven parts, text matching, playback boundaries, A/B, calibration, package mock roundtrip, persistence')
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
