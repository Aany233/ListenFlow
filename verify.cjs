// npm install playwright; run with Node 20+ and Chrome
const {chromium}=require('playwright'),path=require('path'),assert=require('node:assert/strict')
;(async()=>{
const b=await chromium.launch({channel:'chrome',headless:true})
try{
const p=await b.newPage({viewport:{width:1260,height:760}});p.setDefaultTimeout(4000)
let errors=[];p.on('pageerror',e=>errors.push(e.message))
await p.addInitScript(()=>{
 window.chrome.webview={
 addEventListener:(n,cb)=>window.reply=cb,
 postMessage:({id,op,data})=>{
 let value=true
 if(op==='save')localStorage.db=data
 if(op==='load')value=localStorage.db
 if(op==='export')window.out=value=data
 if(op==='ai')value=JSON.stringify({choices:[{message:{content:window.fail?'{}':JSON.stringify({vocabulary:[{word:'station',meaning:'车站'}]})}}]})
 queueMicrotask(()=>reply({data:{id,value}}))
 }}
})
const loc=q=>p.locator(q).first(),click=act=>loc('[data-act='+act+']').click(),step=i=>loc('[data-act=step][data-val="'+i+'"]').click(),val=f=>p.evaluate(f)
await p.goto(require('url').pathToFileURL(path.resolve('ui/index.html')).href)
if(await val(()=>dialog.open))await click('helpSkip')
await click('open')
await p.waitForFunction(()=>loaded)
await click('play');await p.waitForFunction(()=>audio.currentTime>.1)
await click('play');await click('fwd');await click('loop');await click('fwd');await click('loop')
assert(await val(()=>task.a>=3&&task.b>=6))
await step(2);await loc('textarea').fill('we arrived at the station today');await step(3)
assert.equal(await loc('textarea').inputValue(),'we arrived at the station today')
await step(4);await click('editOriginal');await loc('#standard').fill('we ran very fast down this road arrived at the station today');await loc('[type=submit]').click()
await p.waitForFunction(()=>report?.miss===6)
assert.deepEqual(await val(()=>[report.ok,report.extra,report.sub]),[6,0,0])
await click('ai');await p.waitForSelector('[data-act=collect]');await click('collect');await val(()=>window.fail=true);await click('ai')
assert.equal(await val(()=>task.vocabulary[0].word),'station')
await click('split');await click('merged')
await step(2);await loc('textarea').fill('unfinished sentence')
await val(()=>flush(true));await p.reload();await click('open')
assert.equal(await loc('textarea').inputValue(),'unfinished sentence')
await p.waitForFunction(()=>loaded)
assert(await val(()=>task.a>=3&&task.b>=6&&audio.currentTime>=3))
await click('nav')
await p.locator('aside [data-val=lib]').click()
await click('new');await loc('#title').fill('Test 123');await loc('[type=submit]').click()
await loc('textarea').fill('hello <abc> & <b>');await step(2);await step(3);await step(4)
await loc('textarea').fill('Hello world');await click('analyze')
assert.equal(await p.locator('#diff abc').count(),0)
await p.locator('aside [data-val=settings]').click()
await loc('#mode').selectOption('dark');await click('savePrefs')
assert.equal(await val(()=>document.body.dataset.theme),'dark')
await click('export');assert(!/(apiKey|apiBase|deepseek|endpoint)/i.test(await val(()=>out)))
const imp=async obj=>{await p.locator('#backup').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(obj))});await p.waitForTimeout(200)}
await imp([{title:'invalid',id:12}]);assert.equal(await val(()=>db.tasks.length),2)
const old={title:'Legacy',id:30,step2Sentences:['hello'],step3Text:'hello',standardText:'Hi',currentStep:4,isAnalyzing:true}
await imp([old,old,{bad:true}]);assert.equal(await val(()=>db.tasks.length),3)
await val(()=>openTask('30'));assert.equal(await val(()=>report.sub),1)
await val(()=>go('book'));await p.waitForSelector('.word')
await val(()=>go('stats'))
assert.deepEqual(errors,[])
console.log('PASS: playback, loop, final draft, alignment, AI mock + schema errors, escaping, reload, preferences, export, malformed & legacy import, deduplication, vocabulary, stats')
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})