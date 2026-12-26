'use strict'
const transferIds=new Map()
const displayBytes=n=>n>=1048576?(n/1048576).toFixed(1)+' MB':n>=1024?Math.ceil(n/1024)+' KB':n+' B'
const secondsLeft=sec=>sec<60?Math.ceil(sec)+' 秒':Math.floor(sec/60)+' 分 '+Math.ceil(sec%60)+' 秒'
function progressEvent(m){
 const s=transferIds.get(m.transfer)
 if(!s||s.done||s.problem)return
 const now=performance.now()
 if(s.stage==='connect')s.body=now
 if(m.bytes>s.bytes||s.stage==='connect')s.last=now
 s.stage=m.stage;s.bytes=m.bytes;s.total=m.total
 paintJob()
}
function progressText(s,now){
 const elapsed=Math.max(0,(now-s.start)/1000)
 if(s.problem)return s.problem
 if(s.done)return s.result
 if(s.stage==='local')return '正在检查本地文件'
 if(s.stage==='connect')return '正在连接 · 已等 '+Math.floor(elapsed)+' 秒，'+(s.label==='音频'&&!s.backup?'12 秒未响应将切换音源':'连接限时 12 秒')
 if(s.stage==='check')return s.label==='音频'?'正在校验音频与分段…':'正在匹配七篇原文…'
 const speed=s.bytes/Math.max(.25,(now-s.body)/1000),idle=(now-s.last)/1000
 const pieces=[s.total?Math.min(99,Math.floor(100*s.bytes/s.total))+'%　'+displayBytes(s.bytes)+' / '+displayBytes(s.total):'已接收 '+displayBytes(s.bytes)]
 if(idle>=3)pieces.push('已停顿 '+Math.floor(idle)+' 秒，18 秒无数据将结束本次请求')
 else if(speed&&now-s.body>=700){
  pieces.push(displayBytes(Math.round(speed))+'/s')
  if(s.total>s.bytes)pieces.push('预计还需 '+secondsLeft((s.total-s.bytes)/speed))
 }else if(!s.bytes)pieces.push('等待数据')
 if(!s.total)pieces.push('总大小未知')
 return pieces.join(' · ')
}
function paintJob(){
 const el=$('#transferState'),job=busy.get(selectedPaper)
 if(!el||!job)return
 const now=performance.now()
 $('#transferClock').textContent=job.cancel?'正在取消…':'已用 '+tm((now-job.start)/1000)
 el.innerHTML=job.states.map(s=>{
  const text=progressText(s,now)
  const bar=s.done||s.problem?'':`<progress aria-label="${s.label}下载进度" ${s.total?'value="'+s.bytes+'" max="'+s.total+'"':''}></progress>`
  return `<div class="netLine"><div><b>${s.label}</b>　${s.source}</div><span>${esc(text)}</span>${bar}${s.previous?'<small>'+esc(s.previous)+'</small>':''}</div>`
 }).join('')
}
function transferWidget(job){
 return `<div class="row"><span id="transferClock"></span>${job.local?'':btn('cetCancel','取消','quiet')}</div>`
}
function noticeFor(id){
 const r=record(id),msg=errors.get(id)
 if(!msg)return ''
 const links=(!r.source?btn('cetMirror','直接试用备用音源','link')+btn('cetPage','打开音频来源 ↗','link','url')+btn('cetPage','备用来源 ↗','link','mirrorPage'):'')+
 (!r.texts.every(Boolean)?btn('cetText','仅重试原文','link')+btn('cetPage','查看原文来源 ↗','link','text'):'')
 return `<div class="ctError" role="alert"><div>${esc(msg)}</div><div class="row wrap">${links}</div></div>`
}
function newState(label,source){
 const time=performance.now()
 return {label,source,start:time,body:time,last:time,stage:'connect',bytes:0,total:0}
}
async function getMaterial(id,job,s,op){
 const token=uid()
 transferIds.set(token,s)
 try{return await call(op,id,{transfer:token,channel:s.backup?'mirror':'main'})}
 finally{transferIds.delete(token)}
}
async function audioTransfer(id,job,s,onlyMirror){
 for(const backup of onlyMirror?[true]:[false,true]){
  if(job.cancel)return
  Object.assign(s,newState('音频',backup?'EDUaah · 备用':'南京大学 · 主源'),{backup})
  paintJob()
  try{
   const f=await getMaterial(id,job,s,'paperAudio')
   if(job.cancel)return
   s.stage='check';paintJob()
   await associate(id,f,{provider:backup?'EDUaah':'南京大学'},job)
   if(job.cancel)return
   s.done=true;s.result='已缓存 · 可开始训练';paintJob();return
  }catch(e){
   if(job.cancel)return
   if(backup)s.problem=(s.previous?s.previous+'\n':'')+'备用音源 · '+e.message
   else s.previous='主音源 · '+e.message
  }
 }
}
async function textTransfer(id,job,s){
 try{
  const raw=await getMaterial(id,job,s,'paperText')
  if(job.cancel)return
  mergeTexts(id,parseTexts(raw))
  s.done=true;s.result='已匹配七篇原文'
 }catch(e){if(!job.cancel)s.problem='原文 · '+e.message}
 paintJob()
}
async function cancelTransfer(id){
 const job=busy.get(id)
 if(!job||job.cancel||job.local)return
 job.cancel=true;paintJob()
 await Promise.all(['audio','text'].map(k=>call('cancel','paper:'+id+k)))
}
async function acquire(id,mode){
 if(busy.has(id))return
 const r=record(id),job={states:[],start:performance.now(),local:mode==='cetLocal',cancel:false}
 errors.delete(id);stopPreview();busy.set(id,job)
 let timer
 try{
  if(job.local){
   job.states.push({...newState('音频','本地文件'),stage:'local'});refreshPaper(id)
   const f=await call('audio')
   if(f)await associate(id,f,{provider:'本地文件'})
   return
  }
  const a=mode!=='cetText'&&!r.source?newState('音频','南京大学'):null
  const t=mode!=='cetMirror'&&!r.texts.every(Boolean)?newState('原文','GitHub Pages'):null
  job.states=[a,t].filter(Boolean)
  if(!job.states.length)return
  refreshPaper(id);timer=setInterval(paintJob,350)
  await Promise.all([a&&audioTransfer(id,job,a,mode==='cetMirror'),t&&textTransfer(id,job,t)])
  const problems=job.states.map(s=>s.problem).filter(Boolean)
  if(job.cancel)toast('已取消，已完成的材料已保留。')
  else if(problems.length){
   const next=!r.source?'可在浏览器打开来源，下载完整录音后点击「关联本地音频」。':'音频已缓存，可以直接开始训练。也可粘贴整套原文。'
   errors.set(id,problems.join('\n')+'\n'+next)
  }
 }catch(e){errors.set(id,e.message)}
 finally{clearInterval(timer);busy.delete(id);refreshPaper(id);if(page==='settings')refreshStorage()}
}
