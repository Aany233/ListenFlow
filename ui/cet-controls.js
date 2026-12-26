'use strict'
function seconds(s){
 if(/^\d+(?:\.\d+)?$/.test(s))return +s
 const m=s.match(/^(\d+):([0-5]?\d(?:\.\d+)?)$/)
 if(!m)throw Error('请填写分:秒或秒数，例如 03:56 或 236.5。')
 return +m[1]*60+Number(m[2])
}
function editPart(id,i,t=attempt(id,i)){
 stopPreview()
 if(task){audio.pause();keepPosition()}
 const r=record(id),[a,b]=bounds(id,i),fmt=n=>n==null?'':Number.isInteger(n)?tm(n):String(n)
 modal(parts[i]+' · 第 '+qs[i]+' 题',`<small>${paperTitle(id)}　·　按整套录音的时间校准</small>
 <div class="row">${field('startAt','起点',fmt(a))}${field('endAt','终点',fmt(b),'录音结尾')}</div>
 ${r.source?'<audio id="calibrate" controls preload="metadata" style="width:100%" src="'+esc(srcPath(r.source))+'"></audio><div class="row">'+btn('cetMark','设为起点','soft','startAt')+btn('cetMark','设为终点','soft','endAt')+btn('cetDefault','默认分段','quiet',i)+'</div>':''}
 <label>本篇原文<textarea id="partText" style="min-height:9em">${esc(t?.original||r.texts[i])}</textarea></label>
 ${t?btn('delete','移入回收站','danger',t.id):''}`,'保存',()=>{
  const original=value('partText')
  if(original.length>40000)throw Error('单篇原文过长')
  if(r.source){
   const from=seconds(value('startAt')),to=seconds(value('endAt'))
   if(from<0||from>=to||to>r.duration+.01)throw Error('终点须晚于起点，且在音频时长内。')
   r.ranges[i]=[from,to]
  }
  r.texts[i]=original
  if(t&&t.original!==original){t.original=original;invalidate(t)}
  syncParts(id)
  if(task){work();attach()}else render()
 })
 const cal=$('#calibrate')
 if(cal){cal.volume=audio.volume;cal.onloadedmetadata=()=>cal.currentTime=a;dialog.addEventListener('close',()=>cal.pause(),{once:true})}
 else $('#startAt').disabled=$('#endAt').disabled=true
 dialog.dataset.paper=id
}
async function cetAction(a,v){
 let id=selectedPaper,i=+v
 if(a==='cetMark'){$('#'+v).value=String(Math.floor($('#calibrate').currentTime*100)/100);return}
 if(a==='cetDefault'){
  id=dialog.dataset.paper
  $('#startAt').value=tm(paper(id).times[i]);$('#endAt').value=String(paper(id).times[i+1]??record(id).duration)
  return
 }
 const last=previewPart
 stopPreview()
 if(a==='cetTab'||a==='cetList'){libTab=a==='cetTab'?v:libTab;if(a==='cetTab')period=condition=searchPaper='';selectedPaper='';render();return}
 if(a==='cetBack'||a==='cetDetail'){
  selectedPaper=v;if(libTab==='mine')libTab='cet';go('lib')
  hint('paper','每套共用一个音频文件。点击篇目右侧的「···」调整起止时间和原文。')
  const r=record(v),src=r.source
  if(src&&!await call('hasMedia',src)&&r.source===src){delete r.source;errors.set(v,'本地音频已移动，请重新关联。听写记录已保留。');syncParts(v)}
  return
 }
 if(a==='cetStar'){const r=record(v);r.star=!r.star;changed(null);refreshPaper(v);return}
 if(a==='cetPackIn'){
  const f=await call('packOpen');if(!f)return
  const meta=JSON.parse(f.meta)
  if(meta.version!==1||!paper(meta.id))throw Error('资源包版本或套次不支持')
  id=meta.id
  const r=record(id)
  if(busy.has(id))throw Error('该套材料正在获取，请稍后再试。')
  if(r.source&&!confirm('替换该套音频和分段？已填写的原文与训练稿会保留。'))return
  const data=lessonData(id,meta)
  await associate(id,{file:f.file,name:id+' · 资源包'},{ranges:data.ranges,provider:'资源包'})
  mergeTexts(id,data.texts);selectedPaper=id;libTab='cet';go('lib');return
 }
 if(!paper(id))return
 const r=record(id)
 switch(a){
  case 'cetPrepare':{
   const after=dialog.dataset.after,index=dialog.dataset.index
   dialog.close();await acquire(id,v)
   if(r.source&&page==='lib'&&selectedPaper===id&&!dialog.open&&!tour)await cetAction(after,index)
   break
  }
  case 'cetMore':refreshPaper(id);modal('试卷与材料',`<div class="helpList">${btn('cetPage','查看音频来源 ↗','','url')+btn('cetPage','备用音频来源 ↗','','mirrorPage')+btn('cetPage','查看原文来源 ↗','','text')+btn('cetTextOnly','仅获取缺少的原文')+btn('cetPaste','粘贴整套原文')+(r.source?btn('storagePaper','导出整套音频', '',id):'')+btn('cetPackOut','导出离线资源包')}</div><small>资源包只含本套音频、分段和原文，不含听写记录、个人设置或密钥。请仅打包有权使用的材料。</small>`);break
  case 'cetPage':dialog.close();refreshPaper(id);await call('page',id,{kind:v});break
  case 'cetPackOut':{
   dialog.close();if(!r.source)throw Error('请先关联本套音频。')
   const meta={version:1,id,duration:r.duration,texts:r.texts,ranges:r.ranges}
   if(await call('packSave',JSON.stringify(meta),{paper:id,file:r.source}))toast('资源包已导出')
   break}
  case 'cetTextOnly':dialog.close();await acquire(id,'cetText');break
  case 'cetGet':case 'cetText':case 'cetLocal':await acquire(id,a);break
  case 'cetCancel':await cancelTransfer(id);break
  case 'cetMirror':await acquire(id,a);break
  case 'cetPaste':
   refreshPaper(id)
   modal('导入七篇原文',`<small>按录音顺序粘贴，篇与篇之间用单独一行 --- 隔开。也支持 Conversation One 至 Recording Three 的英文标题。</small>
    <textarea id="fullText" class="big" placeholder="第一篇原文&#10;---&#10;第二篇原文…"></textarea><label class="row"><input id="replaceText" type="checkbox">替换已有原文</label>`,'导入',()=>{
     const texts=parseTexts(value('fullText'))
     mergeTexts(id,texts,$('#replaceText').checked);toast('已处理七篇原文')
    });break
  case 'cetEdit':refreshPaper(id);editPart(id,i);break
  case 'cetResume':{
   const recent=list().find(t=>t.paper===id&&!done(t))
   return cetAction('cetStart',String(recent?.part??Math.max(0,parts.findIndex((_,j)=>!attempt(id,j)))))
  }
  case 'cetStart':case 'cetPreview':{
   if(!r.source){
    refreshPaper(id)
    if(busy.has(id))return toast('材料正在获取，请稍候。')
    modal('准备'+parts[i],'<small>本篇使用整套录音。可以从来源网站获取音频与原文，也可以选择自己的完整录音。</small><div class="row wrap">'+btn('cetPrepare','关联本地音频','quiet','cetLocal')+btn('cetPrepare','获取音频与原文','primary','cetGet')+'</div>')
    dialog.dataset.after=a;dialog.dataset.index=i;return
   }
   if(a==='cetPreview'){if(i===last)return refreshPaper(id);return audition(id,i)}
   let t=attempt(id,i)
   if(!t){
    const [from,to]=bounds(id,i)
    t=Object.assign(fresh(paperTitle(id)+' · '+parts[i]),{paper:id,part:i,from,to,source:r.source,audioName:r.name,duration:to-from,original:r.texts[i]})
    db.tasks.push(t)
   }
   openTask(t.id);break
  }
 }
}
