'use strict'
let libTab='mine', selectedPaper='', searchPaper='', period='', condition='',preview=null, previewPart=-1
const parts=['长对话 1','长对话 2','听力篇章 1','听力篇章 2','讲座 1','讲座 2','讲座 3']
const qs=['1–4','5–8','9–11','12–15','16–18','19–21','22–25']
const paper=id=>CATALOG.find(p=>p.id===id)
const dateLabel=id=>id.slice(0,4)+' 年 '+Number(id.slice(4,6))+' 月'
const paperTitle=id=>dateLabel(id)+' · 第'+(id.endsWith('1')?'一':'二')+'套'
const record=id=>db.papers[id]??={texts:Array(7).fill(''),ranges:Array(7).fill(null)}
const attempt=(id,i)=>list().find(t=>t.paper===id&&t.part===i)
const done=t=>!!(t&&t.step===4&&t.original.trim()&&t.final.trim())
const busy=new Map(),errors=new Map()
function tabs(){
 return '<div class="segments libTabs">'+[['mine','我的训练'],['cet','CET-6 真题'],['star','收藏材料']].map(([k,s])=>btn('cetTab',s,k===libTab?'sel':'',k)).join('')+'</div>'
}
function fav(id){
 const yes=db.papers[id]?.star
 return btn('cetStar',icon('bookmark',19),'pin '+(yes?'pinned':''),id,yes?'取消收藏':'收藏试卷')
}
function cetLibrary(){
 if(selectedPaper)return details(selectedPaper)
 const periods=[...new Set(CATALOG.map(p=>p.id.slice(0,6)))].sort().reverse()
 main.innerHTML=heading('训练资料库',btn('cetPackIn',icon('folder',17)+' 导入资源包','soft'))+tabs()+
 `<div class="ctFilters"><input id="lookup" aria-label="搜索真题" placeholder="搜索年份、月份或套次" value="${esc(searchPaper)}">
 <select id="period" aria-label="考试日期"><option value="">全部年月</option>${periods.map(d=>'<option value="'+d+'">'+dateLabel(d)+'</option>').join('')}</select>
 <select id="condition" aria-label="练习状态"><option value="">全部状态</option><option>未开始</option><option>练习中</option><option>已完成</option><option>已缓存</option><option>缺少音频</option></select></div>
 <div id="papers"></div><small class="credit">按需获取整套音频，每套分为 7 篇。也可以直接关联自己的文件。</small>`
 $('#period').value=period;$('#condition').value=condition
 for(let el of document.querySelectorAll('.ctFilters>*'))el.oninput=drawPapers
 drawPapers()
}
function drawPapers(){
 period=value('period');condition=value('condition');searchPaper=value('lookup')
 const norm=s=>s.replace(/[\s.·年月\/\-]/g,'').replace(/一/g,'1').replace(/二/g,'2').toLowerCase()
 let html=''
 for(const {id} of CATALOG){
  const r=db.papers[id]||{},title=paperTitle(id)
  if(libTab==='star'&&!r.star||!id.startsWith(period)||![title,id,'CET6 '+title].some(s=>norm(s).includes(norm(searchPaper))))continue
  const ts=parts.map((_,i)=>attempt(id,i)),n=ts.filter(done).length,status=n===7?'已完成':ts.some(Boolean)?'练习中':'未开始'
  if(condition&&condition!==status&&condition!==(r.source?'已缓存':'缺少音频'))continue
  html+=`<div class="paperRow">${btn('cetDetail',`<span class="stamp">${id.slice(2,4)}<b>${id.slice(4,6)}</b></span><span class="ctTitle"><strong>${title}</strong><small>${r.source?'已缓存':'待关联音频'}　·　${r.texts?.filter(Boolean).length||0} 篇原文</small></span><span class="progress7"><small>${status}　${n} / 7</small><i style="--pct:${100*n/7}%"></i></span>`,'paperLink',id)}${fav(id)}${btn('cetDetail',icon('next',18),'plain',id,'查看七篇')}</div>`
 }
 $('#papers').innerHTML=html||'<div class="emptyWords"><h2>'+(libTab==='star'&&!searchPaper&&!period&&!condition?'暂时没有收藏':'没有匹配的试卷')+'</h2><p>在真题列表中点击书签收藏整套试卷。</p>'+btn('cetTab','查看全部真题','soft','cet')+'</div>'
}
function bounds(id,i,r=record(id)){
 const starts=paper(id).times
 return r.ranges[i]||[starts[i],starts[i+1]??r.duration]
}
function details(id){
 const r=record(id),job=busy.get(id)
 main.innerHTML=`<div class="between ctBack">${btn('cetList',icon('back',16)+' 返回列表','link')}<div class="row">${fav(id)}${btn('cetMore',icon('more'),'plain',id,'原文、资源包与来源')}</div></div>`+
 heading(paperTitle(id),'','CET-6　/　听力真题')+
 `<div class="ctAssets"><div><strong>${r.source?'已缓存 · '+tm(r.duration):'准备训练材料'}</strong><small>${r.texts.filter(Boolean).length} / 7 篇原文　·　${r.source?esc([r.provider,r.name].filter(Boolean).join(' · ')):job?'已完成的内容会自动保留':'主源无响应时自动尝试 EDUaah 备用音源'}</small></div>
 <div class="row wrap">${job?transferWidget(job):btn('cetLocal',icon('folder',17)+(r.source?' 更换音频':' 关联本地音频'),'quiet')+
 (!r.source?btn('cetGet','获取音频与原文','primary'):r.texts.every(Boolean)?btn('cetResume',icon('play',16)+' 继续训练','primary'):btn('cetText','获取缺少的原文','soft'))}</div></div>
 ${job?'<div id="transferState" aria-label="材料获取进度"></div>':noticeFor(id)}
 <div class="between ctSub"><h2>分篇练习</h2>${btn('cetPaste','粘贴整套原文','link')}</div>
 ${parts.map((label,i)=>{
  const t=attempt(id,i),[a,b]=bounds(id,i)
  return `<div class="partRow">${btn('cetPreview',icon(previewPart===i?'pause':'play',16),'audition',i,previewPart===i?'停止试听':'试听前 15 秒')}<div class="ctTitle"><strong>${label}</strong><small>第 ${qs[i]} 题　·　${tm(a)} – ${b?tm(b):'结尾'}</small></div>
  <small class="ctState">${done(t)?'已完成':t?stages[t.step-1]+' '+tm(t.pos):r.texts[i]?'原文就绪':'未开始'}</small>
  ${btn('cetStart',done(t)?'查看分析':t?'继续训练':'开始训练','soft',i)}
  ${btn('cetEdit',icon('more',19),'plain',i,'校准分段与原文')}</div>`
 }).join('')}
 <div class="credit">分段包含录音中的提示或题目。若起止点有偏差，点击每篇右侧的「···」校准。<br>来源　${btn('cetPage','南京大学 · 音频 ↗','link','url')}${btn('cetPage','EDUaah · 备用音频 ↗','link','mirrorPage')}${btn('cetPage','第三方整理 · 原文 ↗','link','text')}</div>`
 if(job)paintJob()
}
function refreshPaper(id){
 if(page!=='lib'||folder||libTab==='mine')return
 if(selectedPaper===id){const y=main.scrollTop;details(id);main.scrollTop=y}
 else if(!selectedPaper)drawPapers()
}
function parseTexts(s){
 const clean=x=>x.split(/(?:原文)?中文译文|原文翻译|参考译文|问题详解|试题解析|Questions?\s+\d+\s+to\s+\d+/i)[0].replace(/^\s*(?:M|W|Man|Woman)\s*[:：]\s*/gim,'').replace(/[\t ]+/g,' ').replace(/\n\s*\n/g,'\n').trim()
 let out=s.replace(/\r/g,'').split(/^\s*-{3,}\s*$/m)
 if(out.length!==7){
  const heads=['Conversation One','Conversation Two','Passage One','Passage Two','Recording One','Recording Two','Recording Three']
  const m=[...s.matchAll(/(?:听力原文\s*[·•:：\-]?\s*|^ *|\n *)(Conversation|Passage|Recording)\s+(One|Two|Three|[1-3])(?=\s|[:：]|$)/gim)]
  const marked=m.filter(x=>x[0].includes('听力原文'))
  const use=marked.length===7?marked:m
  if(use.length!==7||use.some((v,i)=>(v[1]+' '+(['','One','Two','Three'][v[2]]||v[2])).toLowerCase()!==heads[i].toLowerCase()))throw Error('未识别出顺序完整的七篇原文，请用单独一行 --- 分隔七篇后粘贴。')
  out=use.map((v,i)=>s.slice(v.index+v[0].length,use[i+1]?.index).replace(/^\s*[:：]/,''))
 }
 out=out.map(clean)
 if(out.some(x=>x.length>40000||(x.match(/[a-z]+/gi)||[]).length<5))throw Error('部分原文内容不完整，请检查分隔位置。')
 return out
}
function syncParts(id){
 const r=record(id)
 for(const t of db.tasks.filter(t=>t.paper===id)){
  const [from,to]=bounds(id,t.part)
  if(!to)continue
  if(task===t&&t.source!==r.source)audio.pause()
  if(t.from!==from||t.to!==to){t.pos=0;t.a=t.b=null}
  Object.assign(t,{from,to,duration:to-from,source:r.source||'',audioName:r.name||''})
  if(!t.original&&r.texts[t.part]){t.original=r.texts[t.part];invalidate(t)}
 }
 changed(null);refreshPaper(id)
 if(task?.paper===id&&!tour){if(task.step===4)work();if(!loaded||audio.getAttribute('src')!==srcPath(task.source))attach()}
}
function mergeTexts(id,texts,overwrite=false){
 const r=record(id)
 texts.forEach((s,i)=>{
  if(!s||!overwrite&&(r.texts[i]||attempt(id,i)?.original))return
  r.texts[i]=s
  const t=attempt(id,i)
  if(t&&t.original!==s){t.original=s;invalidate(t)}
 })
 syncParts(id)
}
function validateRanges(id,r){
 const len=r.duration
 if(!Number.isFinite(len)||len<=paper(id).times[6])throw Error('音频太短，请选择与该套次对应的完整录音。')
 for(let i=0;i<7;i++){
  const [a,b]=bounds(id,i,r)
  if(!Number.isFinite(a)||!Number.isFinite(b)||a<0||a>=b||b>len+.01)throw Error('分段超过录音时长，请检查文件或起止点。')
 }
}
async function associate(id,f,extra={},job=null){
 if(!f)return
 const duration=await checkAudio(f.file),r=record(id)
 if(job?.cancel)return
 const next={...r,...extra,duration,source:f.file,name:f.name}
 validateRanges(id,next)
 Object.assign(r,next);syncParts(id)
}
function stopPreview(){
 if(!preview)return
 const a=preview;preview=null;previewPart=-1;a.onerror=null;a.pause();a.removeAttribute('src');a.load()
}
function audition(id,i){
 const a=preview=new Audio(srcPath(record(id).source)),[from,to]=bounds(id,i)
 previewPart=i;refreshPaper(id);a.volume=audio.volume
 function end(error){if(preview!==a)return;stopPreview();refreshPaper(id);if(error)toast('试听失败，请重新关联音频。')}
 a.onloadedmetadata=()=>{if(preview!==a)return;a.currentTime=from;a.play().catch(()=>end(true))}
 a.ontimeupdate=()=>{if(a.currentTime>=Math.min(to,from+15))end()}
 a.onerror=()=>end(true);a.onended=()=>end()
}
function backupPapers(){
 return Object.fromEntries(Object.entries(db.papers).map(([id,r])=>[id,{duration:r.duration,ranges:r.ranges,texts:r.texts,star:!!r.star}]))
}
function lessonData(id,obj){
 const texts=Array.from({length:7},(_,i)=>str(obj?.texts?.[i]).slice(0,40000))
 const ranges=Array.from({length:7},(_,i)=>{const v=obj?.ranges?.[i];return Array.isArray(v)&&v.length===2&&v.every(Number.isFinite)?v:null})
 const data={duration:num(obj?.duration),ranges,texts,star:!!obj?.star}
 if(data.duration)validateRanges(id,data)
 else data.ranges.fill(null)
 return data
}
function restorePapers(records,added){
 let count=0
 for(const {id} of CATALOG){
  if(records?.[id]&&!db.papers[id]?.source&&!db.papers[id]?.texts.some(Boolean)){
   try{db.papers[id]=lessonData(id,records[id]);count++}catch{}
  }
  for(const t of added.filter(x=>x.paper===id)){
   const r=record(id)
   if(!r.texts[t.part])r.texts[t.part]=t.original
   if(r.source){const [from,to]=bounds(id,t.part);Object.assign(t,{source:r.source,from,to,duration:to-from,audioName:r.name})}
  }
 }
 return count
}
