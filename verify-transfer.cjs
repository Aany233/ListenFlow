const {chromium}=require('playwright'),path=require('path'),assert=require('node:assert/strict')
;(async()=>{
const b=await chromium.launch({channel:'chrome',headless:true})
try{
const p=await b.newPage({viewport:{width:1170,height:775}});p.setDefaultTimeout(5500)
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
await p.addInitScript(()=>{
 window.requests=[];window.waiting={};window.replyTo=(id,value,error)=>reply({data:{id,value,error}})
 window.chrome.webview={
 addEventListener:(n,cb)=>window.reply=cb,
 postMessage:({id,op,data,transfer,channel})=>{
 if(op==='paperAudio'||op==='paperText'){
  requests.push([op,channel]);waiting[op]={id,transfer};return
 }
 if(op==='cancel'){
 const op=data.endsWith('audio')?'paperAudio':'paperText'
 if(waiting[op])replyTo(waiting[op].id,null,'已取消获取。')
 }
 queueMicrotask(()=>replyTo(id,op==='load'?null:true))
 }}
})
await p.goto(require('url').pathToFileURL(path.resolve('ui/index.html')).href)
const click=a=>p.locator('[data-act='+a+']').first().click(),val=f=>p.evaluate(f)
await click('helpSkip')
await val(()=>{CATALOG.find(c=>c.id==='202512-1').times=[0,4,8,12,16,20,24];libTab='cet';selectedPaper='202512-1';go('lib')})
await click('cetGet')
assert.equal(await val(()=>requests.length),2)
await val(()=>{const f=waiting.paperAudio; reply({data:{transfer:f.transfer,stage:'body',bytes:1048576,total:4194304}});window.oldTransfer=f.transfer})
assert.match(await p.locator('#transferState').innerText(),/25%/)
await p.waitForFunction(()=>document.querySelector('#transferState').innerText.includes('预计'))
if(process.env.SHOTS)await p.screenshot({path:path.join(process.env.SHOTS,'transfer.png')})
await val(()=>replyTo(waiting.paperAudio.id,null,'连接超时，12 秒内未收到响应。'))
await p.waitForFunction(()=>requests.length===3)
assert.equal(await val(()=>requests[2][1]),'mirror')
await val(()=>{reply({data:{transfer:oldTransfer,stage:'body',bytes:1,total:2}});reply({data:{transfer:waiting.paperAudio.transfer,stage:'body',bytes:12000,total:0}})})
assert.match(await p.locator('#transferState').innerText(),/总大小未知/)
await val(()=>{replyTo(waiting.paperText.id,null,'HTTP 403');replyTo(waiting.paperAudio.id,{file:'sample.wav',name:'Demo.wav'})})
await p.waitForSelector('.ctError')
assert(await val(()=>record(selectedPaper).source==='sample.wav'&&record(selectedPaper).provider==='EDUaah'))
await val(()=>{selectedPaper='202512-2';render()})
await click('cetGet');await click('cetCancel')
await p.waitForFunction(()=>busy.size===0)
assert.equal(await val(()=>requests.length),5)
assert.equal(await p.locator('.ctError').count(),0)
await click('cetGet')
await val(()=>{replyTo(waiting.paperText.id,Array(7).fill('Here is my own sample sentence.').join('\n---\n'));replyTo(waiting.paperAudio.id,null,'连接超时。')})
await p.waitForFunction(()=>requests.length===8)
await val(()=>replyTo(waiting.paperAudio.id,null,'HTTP 404'))
await p.waitForSelector('.ctError')
assert(await val(()=>record(selectedPaper).texts.every(Boolean)&&!record(selectedPaper).source))
assert.match(await p.locator('.ctError').innerText(),/连接超时。[\s\S]*HTTP 404/)
await click('cetMirror');assert.equal(await val(()=>requests.length),9)
await click('cetCancel')
assert.deepEqual(errors,[])
console.log('PASS parallel fetch, known and unknown size, ETA, failover, stale progress, cancellation, partial success, mirror retry')
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})