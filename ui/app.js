'use strict'
const $=s=>document.querySelector(s),main=$('main'),dialog=$('dialog'),audio=$('#audio')
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const btn=(act,label,cl='',arg='',title='')=>`<button type="button" class="${cl}" data-act="${act}" data-val="${esc(arg)}" ${title?'title="'+esc(title)+'" aria-label="'+esc(title)+'"':''}>${label}</button>`
const tm=t=>Math.floor((t||0)/60).toString().padStart(2,'0')+':'+String(Math.floor(t||0)%60).padStart(2,'0')
const day=()=>new Date().toLocaleDateString('sv-SE')
const dayOf=t=>new Date(t).toLocaleDateString('zh-CN',{month:'long',day:'numeric'})
const stages=['通听','精听','修正','分析']
let db,task=null,page='home',folder='',focusMode=false,collapsed=false,toastTimer,saveTimer,revision=0,dirty=false,filter=false,split=false,report=null,playingRow=-1
const pending=new Map(),running=new Set()
window.failures=[]
window.onerror=(msg,url,line)=>window.failures.push(msg+' '+line)
function call(op,data='',more={}){
 return new Promise((resolve,reject)=>{
  const id=uid();pending.set(id,{resolve,reject})
  chrome.webview.postMessage({id,op,data,...more})
 })
}
chrome.webview.addEventListener('message',({data:r})=>{
 if(r.storageProgress!=null){storageProgress(r.storageProgress,r.total);return}
 if(r.transfer){progressEvent(r);return}
 const p=pending.get(r.id);if(!p)return;pending.delete(r.id)
 if(r.error)p.reject(Error(r.error));else p.resolve(r.value)
})
function toast(text){$('#toast').textContent=text;$('#toast').classList.add('on');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('on'),3500)}
function changed(t=task){
 if(tour&&t===task)return
 if(t)t.updated=Date.now()
 dirty=window.unsaved=true;revision++
 if($('#saved'))$('#saved').textContent='保存中…'
 clearTimeout(saveTimer);saveTimer=setTimeout(()=>flush(),330)
}
async function flush(force=false){
 if(!db||(!dirty&&!force))return
 let rev=revision
 try{
  await call('save',JSON.stringify(db))
  if(rev===revision){dirty=window.unsaved=false;if($('#saved'))$('#saved').innerHTML=icon('check',16)+' 已自动保存'}
  return rev===revision
 }catch(e){toast('未保存 · '+e.message);if($('#saved'))$('#saved').textContent='保存失败'}
}
function list(){return db.tasks.filter(t=>!t.deleted).sort((a,b)=>b.updated-a.updated)}
function nav(){
 $('#helpPop')?.remove();if(focusMode)$('#tip')?.remove()
 theme()
 document.body.classList.toggle('fold',collapsed);document.body.classList.toggle('focus',focusMode)
 $('aside').innerHTML=`<div class="brand">${btn('fold','<img src="logo.png" alt="">','logo','','展开或收起侧栏')}<strong>ListenFlow</strong>${btn('fold',icon('back',16),'collapse','','收起侧栏')}</div>
 ${[['home','首页'],['lib','训练资料库'],['book','生词本'],['stats','学习统计']].map(([p,title])=>btn('nav',icon(p)+'<span>'+title+'</span>','nav '+((page===p||p==='lib'&&task)&&!folder?'active':''),p,title)).join('')}
 <div class="folderHead">文件夹 ${btn('folderNew',icon('plus',18),'','','新建文件夹')}</div>
 <div class="folders">${db.folders.map(f=>btn('folder',icon('folder',18)+'<span>'+esc(f)+'</span>','nav small '+(folder===f?'active':''),f,f)).join('')}</div>
 <div class="bottomNav">${btn('nav',icon('gear')+'<span>设置</span>','nav settings '+(page==='settings'?'active':''),'settings','设置')}${btn('helpMenu','<span>?</span>','helpIcon','','帮助与使用指南 · F1')}</div>`
}
function go(where,f=''){
 $('#toast').classList.remove('on')
 stopPreview();$('#tip')?.remove();if(f){libTab='mine';selectedPaper=''}
 if(task){audio.pause();keepPosition();changed();detach()}
 task=null;page=where;folder=f;focusMode=false;nav();render();flush()
}
function render(){
 main.className=task?'workspace':'regular'
 main.scrollTop=0
 if(task)return work()
 if(page==='home')home()
 if(page==='lib')library()
 if(page==='settings')settings()
 if(page==='book')book()
 if(page==='stats')stats()
}
function heading(title,right='',sub=''){
 return `<header class="between"><div>${sub?'<div class="muted">'+sub+'</div>':''}<h1>${esc(title)}</h1></div><div class="row">${right}</div></header>`
}
const newBtn=()=>btn('new',icon('plus',18)+' 新建训练','soft')
function home(){
 const ts=list(),t=ts[0],h=new Date().getHours(),g=h<6?'夜深了':h<12?'上午好':h<18?'下午好':'晚上好'
 const name=db.name===undefined?'':db.name
 main.innerHTML=heading(g+(name?'，'+name:''),newBtn(),new Date().toLocaleDateString('zh-CN',{month:'long',day:'numeric',weekday:'long'}))+
 `<section class="hero"><div class="heroCopy"><div>${t?esc(t.folder)+'　·　'+(t.sample?'示例对话':stages[t.step-1]):'ListenFlow'}</div>
 <h1>${t?esc(t.title):'开始第一次听写'}</h1>
 ${t&&t.source?`<div class="row times"><div class="track"><i style="width:${Math.min(100,100*t.pos/(t.duration||1))}%"></i></div>${tm(t.pos)} / ${tm(t.duration)}</div>`:''}
 ${btn(t?'open':'new',icon('play',17)+(t?(t.sample&&t.step===1&&!t.pos?'开始示例':t.step===4?'查看分析':'继续'+stages[t.step-1]):'新建训练'),'primary',t?.id)}</div></section>
 <div class="between"><h2>最近训练</h2>${btn('nav','查看全部 '+icon('next',15),'link','lib')}</div>
 ${rows(ts.slice(0,3))}<div class="between week"><span class="row">${icon('wave')} 本周已训练　${elapsed(weekTime())}</span>${btn('nav','学习统计 '+icon('next',15),'link','stats')}</div>`
}
function rows(ts){
 return ts.map(t=>`<div class="taskRow">${btn('open',`<span class="cover ${t.sample?'photo':''}">${t.sample?'':icon('wave',27)}</span><div class="rowTitle"><strong>${esc(t.title)}</strong><small>${esc(t.folder)}　·　${t.duration?tm(t.duration):'文本练习'}</small></div><small class="status st${t.step}">${stages[t.step-1]}</small><small class="date">${dayOf(t.updated)}</small>`,'taskLink',t.id)}
 ${btn('manage',icon('more'),'plain',t.id,'管理任务')}</div>`).join('')||'<p class="muted empty">这里还没有训练记录。</p>'
}
function library(){
 if(!folder&&libTab!=='mine')return cetLibrary()
 main.innerHTML=heading(folder||'训练资料库',btn('import','导入备份','quiet')+newBtn())+
 `${folder?"":tabs()}<div class="between tools"><input id="search" placeholder="搜索训练标题或文件夹"><button data-act="trash">${icon('trash',17)} 回收站</button></div><div id="items"></div>`
 $('#search').oninput=()=>{let q=$('#search').value.toLowerCase();$('#items').innerHTML=rows(list().filter(t=>(!folder||t.folder===folder)&&(t.title+t.folder).toLowerCase().includes(q)))}
 $('#search').oninput()
}
function openTask(id,step){
 task=db.tasks.find(t=>t.id===id)
 if(!task)return
 if(step)task.step=step;stopPreview();$('#tip')?.remove()
 page='work';folder='';filter=split=focusMode=false;playingRow=-1;nav();render();attach();changed()
}
function setStep(step){
 $('#tip')?.remove()
 if(step<1||step>4)return
 if(task.step===2&&step!==2&&task.draft.trim()&&!submitLine())return
 if(step>=3&&!task.final.trim())task.final=task.lines.join(' ')||task.notes
 if(step===4&&!task.final.trim()){toast('请先填写听写稿');step=3}
 if(task.step!==step){audio.pause();clipEnd=null;queue=[];playingRow=-1}
 task.step=step;changed();work()
}
function editBox(field,placeholder,cl=''){
 return `<textarea class="${cl}" data-field="${field}" spellcheck="false" placeholder="${placeholder}">${esc(task[field])}</textarea>`
}
function work(){
 const t=task
 report=null
 main.innerHTML=`<div class="workHead">
 ${t.paper?btn('cetBack',icon('back',21),'plain',t.paper,'返回试卷'):btn('nav',icon('back',21),'plain','home','返回首页')}<div class="thumb ${t.sample?'photo':''}">${t.sample?'':icon('wave',28)}</div>
 <div class="workTitle"><h2>${esc(t.title)}</h2><small>${esc(t.folder)}　·　${t.sample?'示例对话':esc(t.audioName||'文本练习')}</small></div>
 <div class="segments">${stages.map((v,i)=>btn('step',v,t.step===i+1?'sel':'',i+1)).join('')}</div>
 ${btn('focus',icon('expand'),'plain','','专注模式 F11')+btn('manage',icon('more'),'plain',t.id,'管理任务与音频')}</div>
 ${t.step!==4?player():''}
 <section id="writing" class="s${t.step}"></section>
 <footer class="between"><small id="saved">${icon('check',16)} 已自动保存</small><div class="row">
 ${t.step>1?btn('step',t.step===4?'返回修正':'上一步','',t.step-1):t.paper?btn('cetBack','返回试卷','',t.paper):btn('nav','返回首页','','home')}
 ${t.step<4?btn('step',['进入精听','完成精听','核对原文'][t.step-1]+icon('arrow',17),'link',t.step+1):btn('editOriginal','编辑原文','link')+(t.sample&&t.original===SAMPLE.lines.join('\n')?btn('wrong',icon('head',17)+' 重听错句','primary'):btn('step','返回精听','primary',2))}</div></footer>`
 const w=$('#writing')
 if(t.step===1)w.innerHTML='<h2>通听笔记</h2>'+editBox('notes','播放音频，记下主题、人物和关键词。可以留空，直接开始精听。','grow')
 if(t.step===2){
  w.innerHTML=`<div class="between"><h2>逐句精听</h2>${t.lines.length?btn('undo','撤回上一句','quiet'):''}</div>
  <div class="lines">${t.lines.map((l,i)=>`<div><small>${String(i+1).padStart(2,'0')}</small>${esc(l)}</div>`).join('')}</div>
  <div class="writer"><div class="top"><b>${String(t.lines.length+1).padStart(2,'0')}</b>${editBox('draft','输入当前句…')}</div>
  <div class="between"><small>Enter 提交　·　Shift + Enter 换行　·　Alt + P 播放</small>${btn('submit','提交该句 ↵','primary')}</div></div>`
  $('.lines').scrollTop=$('.lines').scrollHeight
  $('.writer textarea').focus()
 }
 if(t.step===3)w.innerHTML='<h2>修正听写稿</h2>'+editBox('final','在这里修正完整听写稿…','grow')+
 (t.lines.length?'<details><summary>查看逐句记录</summary><p>'+esc(t.lines.join(' '))+'</p></details>':'')
 if(t.step===4)analysis()
 bindPlayer()
 if(!tour&&t.step===2)hint('listen','输入时按 Alt + P 播放或暂停，按 Enter 提交这一句。')
}
function analysis(){
 const w=$('#writing'),t=task
 try{report=align(t.final,t.original)}catch(e){
  w.innerHTML='<h2>标准听力原文</h2>'+editBox('original','粘贴标准原文，保留标点，便于逐句比对。','grow')+'<div class="between"><small>'+esc(e.message)+'</small>'+btn('analyze','生成对比','primary')+'</div>';return
 }
 const r=report
 w.innerHTML=`<section class="metrics"><div class="score" style="--score:${r.score}%"><b>${r.score}%</b></div><div>听写正确率<small>${r.ok} / ${r.n} 词</small></div>
 ${[[r.miss,'漏听'],[r.sub,'替换'],[r.extra,'多写'],[r.wer+'%','词错误率'],[tm(t.seconds),'训练用时']].map(a=>`<div><strong>${a[0]}</strong><small>${a[1]}</small></div>`).join('')}</section>
 <div class="between"><div class="row"><h2>原文对照</h2><div class="segments mini">${btn('merged','合并标注',split?'':'sel')+btn('split','左右对照',split?'sel':'')}</div></div><label class="row">只看错句 <input id="filter" type="checkbox" ${filter?'checked':''}></label></div>
 <small class="legend"><i></i>漏听　<i></i>多写　<i></i>替换</small>
 <div id="diff"></div>
 <div class="between"><h3>${icon('spark',18)} 听力难点</h3>${btn(running.has(t.id)?'cancel':'ai',running.has(t.id)?'取消分析':'AI 提取生词','link')}</div>
 <div id="words"></div>`
 $('#filter').onchange=e=>{filter=e.target.checked;drawDiff()}
 drawDiff();drawWords()
}
function drawDiff(){
 const r=report
 $('#diff').innerHTML=(split?'<div class="two"><small>听写稿</small><small>标准原文</small></div>':'')+r.rows.map((row,i)=>{
  if(filter&&row.every(o=>o.type==='ok'))return ''
  function words(side){
   return row.map(({a,b,type})=>{
    const raw=x=>x?esc(x.raw+x.after):''
    if(side==='u')return a?(type==='ok'?raw(a):'<del>'+raw(a)+'</del>'):''
    if(side==='s')return b?(type==='ok'?raw(b):'<ins>'+raw(b)+'</ins>'):''
    return type==='ok'?raw(b):type==='miss'?'<ins>'+raw(b)+'</ins>':type==='extra'?'<del>'+raw(a)+'</del>':'<del>'+raw(a)+'</del> <mark>'+raw(b)+'</mark>'
   }).filter(Boolean).join(' ')
  }
  return `<div class="sentence ${i===playingRow?'playing':''}" data-row="${i}"><small>${String(i+1).padStart(2,'0')}</small>
  ${split?'<div class="two"><div>'+words('u')+'</div><div>'+words('s')+'</div></div>':'<div>'+words()+'</div>'}
  ${task.sample&&task.original===SAMPLE.lines.join('\n')&&SAMPLE.times[i]!=null?btn('replay',icon('sound',19),'link',i,'重听本句'):''}</div>`
 }).join('')||'<small>没有错句</small>'
}
function drawWords(){
 $('#words').innerHTML=task.vocabulary.map((v,i)=>`<div class="word"><div><b>${esc(v.word)}</b>　${esc(v.phonetic)}　${esc(v.meaning)}<small>${esc(v.forms)}</small></div>${btn('collect',icon('bookmark',16)+' 加入生词本','link',i)}</div>`).join('')||'<small style="display:inline">设置模型后可提取生词，也可以手动添加。</small>'+btn('manual','添加生词','link')
}
function book(){
 main.innerHTML=heading('生词本',btn('manual','＋ 添加生词','soft'))+(db.words.map((v,i)=>`<div class="word"><div><strong>${esc(v.word)}</strong>　${esc(v.phonetic)}　${esc(v.meaning)}<small>${esc(v.forms)}</small></div>${btn('forget','移除','quiet',i)}</div>`).join('')||`<section class="emptyWords"><div class="bookEmblem">${icon('book',38)}</div><h2>还没有收藏的生词</h2><p>在训练分析中收藏单词和短语，也可以手动添加。</p>${btn('nav','前往训练资料库 '+icon('arrow',17),'link','lib')}</section>`)
}
function elapsed(s){return Math.floor(s/60)+' 分 '+Math.floor(s%60)+' 秒'}
function days(){
 const d=new Date();d.setDate(d.getDate()-(d.getDay()+6)%7)
 return Array.from('一二三四五六日',wd=>{let sec=db.days[d.toLocaleDateString('sv-SE')]||0;d.setDate(d.getDate()+1);return {wd,sec}})
}
function weekTime(){return days().reduce((s,d)=>s+d.sec,0)}
function stats(){
 const ds=days(),max=Math.max(60,...ds.map(d=>d.sec))
 main.innerHTML=heading('学习统计')+`<h2>本周训练　${elapsed(weekTime())}</h2>
 <div class="chart">${ds.map(d=>`<div><small>${tm(d.sec)}</small><i style="height:${3+155*d.sec/max}px"></i>周${d.wd}</div>`).join('')}</div>
 <h2>训练记录</h2>${rows(list())}`
}