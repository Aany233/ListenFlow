function modal(title,body,ok,save){
 dialog.innerHTML=`<form><div class="between"><h2>${title}</h2>${btn('close',icon('close'),'plain','','关闭')}</div>${body}
 <div id="warning"></div><div class="end">${btn('close','取消','quiet')}${save?'<button type="submit" class="primary">'+ok+'</button>':''}</div></form>`
 dialog.showModal()
 dialog.querySelector('form').onsubmit=async e=>{
  e.preventDefault();if(!save)return
  const submit=e.submitter
  try{if(submit)submit.disabled=true;await save();dialog.close()}catch(ex){$('#warning').textContent=ex.message}finally{if(submit)submit.disabled=false}
 }
}
function field(id,label,value='',hint='',type='text'){return `<label>${label}<input id="${id}" type="${type}" autocomplete="off" value="${esc(value)}" placeholder="${esc(hint)}"></label>`}
function value(id){return $('#'+id).value.trim()}
let localFile
async function checkAudio(s){
 if(!s)return 0
 return await new Promise((resolve,reject)=>{
  const a=new Audio();let timeout=setTimeout(fail,15000)
  function fail(){clearTimeout(timeout);reject(Error('音频加载失败。请检查格式或链接，原音源已保留。'))}
  a.onerror=fail;a.onloadedmetadata=()=>{clearTimeout(timeout);if(Number.isFinite(a.duration)&&a.duration>0)resolve(a.duration);else fail()}
  a.src=srcPath(s);a.preload='metadata';a.load()
 })
}
function manage(t){
 if(t?.paper)return editPart(t.paper,t.part,t)
 localFile=null
 let initial=t?.source||''
 modal(t?'管理训练':'新建训练',field('title','训练名称',t?.title,'例如：六级听力 · 第一套')+
 `<label>文件夹<select id="which">${db.folders.map(f=>`<option ${f===(t?.folder||folder)?'selected':''}>${esc(f)}</option>`).join('')}</select></label>
 <label>音频来源</label><div class="row">${btn('choose',icon('folder',17)+' 本地文件','soft')}<small id="filename">${esc(t?.audioName||'可稍后添加')}</small>${btn('removeSource','移除','quiet')}</div>
 <input id="url" type="url" placeholder="或粘贴音频直链 https://…" value="${esc(isURL(initial)?initial:'')}">
 <small>本地文件会复制到资料库，JSON 备份不含音频。导入的音频可用 A/B 循环，按句重听仅适用于带时间戳的示例。</small>
 <label>标准原文（选填）<textarea id="standard" placeholder="可在分析时再填写">${esc(t?.original||'')}</textarea></label>
 ${t?btn('delete','移入回收站','danger',t.id):''}`,t?'保存':'创建训练',async()=>{
  let title=value('title')||localFile?.name.replace(/\.[^.]+$/,'')||'新训练 · '+dayOf(Date.now())
  let url=value('url')
  if(url&&!isURL(url))throw Error('请输入有效的 HTTP(S) 音频地址')
  const target=t||fresh(title)
  let src=url||localFile?.file||(!localFile&&!isURL(initial)?initial:'')
  if(src!==initial){
   const duration=await checkAudio(src)
   Object.assign(target,{source:src,audioName:url?new URL(url).pathname.split('/').pop()||'网络音频':localFile?.name||'',duration,pos:0,a:null,b:null,sample:src==='sample.wav'})
  }
  target.title=title;target.folder=value('which')
  if(target.original!==value('standard')){target.original=value('standard');invalidate(target)}
  if(!t)db.tasks.push(target)
  changed(target)
  if(!t)openTask(target.id)
  else if(task){if(initial!==src)attach();work()}
  else render()
 })
 $('#url').oninput=()=>{localFile=null;$('#filename').textContent='网络音频'}
}
function invalidate(t){t.vocabulary=[];t.version=(t.version||0)+1;if(running.has(t.id))call('cancel',t.id)}
function updateLines(){
 const old=task.lines.join(' ')
 if(task.final&&task.final!==old&&!confirm('逐句记录将替换已修正的稿件。确认继续？'))return false
 task.final='';invalidate(task);return true
}
function submitLine(){
 if(!task.draft.trim())return true
 if(!updateLines())return false
 task.lines.push(task.draft.trim());task.draft='';changed();work();if(tour)placeGuide();return true
}
function settings(){
 main.innerHTML=heading('设置')+`<div class="prefs"><div class="prefsCol"><section><h2>个人偏好</h2>
 ${field('name','称呼',db.name??'','可留空')}
 <label>外观<select id="mode"><option value="light">浅色</option><option value="dark">深色</option><option value="auto">跟随系统</option></select></label>
 <label>界面缩放<select id="scale">
 <option value="90">紧凑　90%</option><option value="100">自动适配　100%</option>
 <option value="110">稍大　110%</option><option value="115">较大　115%</option>
 <option value="125">大号　125%</option><option value="130">特大　130%</option></select></label>
 <small>随窗口大小自动调整。比例在自动适配基础上生效，选择后立即保存。</small>
 </section><section><h2>AI 分析</h2>${field('endpoint','接口地址',db.url)}${field('model','模型名称',db.model)}${field('key','API Key','','留空保留该接口的已存密钥','password')}
 <small id="keyState"></small><small>按接口地址保存在 Windows 凭据管理器中。点击 AI 提取时才会将听写稿和原文发送到所选接口。请只使用可信地址。</small>
 <div class="row">${btn('savePrefs','保存设置','primary')+btn('clearKey','清空当前接口密钥','quiet')}</div>
 </section></div><div class="prefsCol"><section id="storagePanel" aria-label="音频存储"><h2>音频存储</h2><small>正在读取…</small></section><section><h2>资料与备份</h2><small>旧版 JSON 可直接导入。导出内容包含训练任务、音频链接与生词，排除 API 设置和音频文件。</small>
 <div class="row wrap">${btn('import','导入备份','soft')+btn('export','导出备份','soft')+btn('restore','读取最近快照','quiet')}</div>
 </section><section><h2>快捷键</h2>
 <dl class="shortcuts">
 <div><dt>播放或暂停</dt><dd>Alt + P</dd></div><div><dt>跳转 3 秒</dt><dd>Alt + ← / →</dd></div>
 <div><dt>提交当前句</dt><dd>Enter</dd></div><div><dt>输入换行</dt><dd>Shift + Enter</dd></div>
 <div><dt>使用指南</dt><dd>F1</dd></div><div><dt>专注模式</dt><dd>F11</dd></div><div><dt>立即保存</dt><dd>Ctrl + S</dd></div>
 </dl></section>
 ${btn('helpAbout','ListenFlow 4.0 · Alpha 3.3','quiet','','关于 ListenFlow')}</div></div>`
 $('#scale').value=String(db.uiScale||100)
 $('#scale').onchange=async()=>{
  db.uiScale=Number(value('scale'))
  changed(null)
  await Promise.all([call('scale',String(db.uiScale)),flush()])
 }
 refreshStorage()
 $('#mode').value=db.mode
 $('#endpoint').onchange=keyState;keyState()
}
async function keyState(){
 let area=$('#keyState');if(!area)return
 try{area.textContent=await call('keyStatus',value('endpoint'))?'已为此地址保存密钥 · 连接尚未验证':'未配置密钥 · 基础训练可离线使用'}catch(e){area.textContent=e.message}
}
async function analyzeAI(){
 const t=task,ver=t.version
 if(running.has(t.id))return
 if(!t.original.trim()||!t.final.trim())throw Error('请先补充听写稿和标准原文')
 running.add(t.id);analysis()
 try{
  const result=await call('ai','听写稿：\n'+t.final+'\n原文：\n'+t.original,{job:t.id,url:db.url,model:db.model})
  let words
  try{
   const raw=JSON.parse(result).choices[0].message.content
   const parsed=JSON.parse(raw.replace(/^\s*```(json)?|```\s*$/gi,'').trim())
   words=vocab(parsed.vocabulary).slice(0,20)
  }catch{throw Error('模型返回格式不正确，原词表已保留。')}
  if(ver===t.version&&!t.deleted){t.vocabulary=words;changed(t);if(t===task)toast('提取了 '+words.length+' 个词汇')}
 }catch(e){if(t===task)toast(e.message)}
 finally{running.delete(t.id);if(t===task&&t.step===4)analysis()}
}
function addWord(v){
 if(db.words.some(x=>x.word.toLowerCase()===v.word.toLowerCase()))return toast('已在生词本中')
 db.words.unshift({...v});changed(null);toast('已加入生词本');if(page==='book')book()
}
async function action(a,v){
 if(audioManaging)return
 if(a.startsWith('storage'))return audioAction(a,v)
 if(a.startsWith('help'))return helpAction(a,v)
 if(!['play','rew','fwd','loop'].includes(a))$('#tip')?.remove()
 if(tour&& !['play','rew','fwd','loop','replay','submit','collect','undo'].includes(a))return
 if(a.startsWith('cet'))return cetAction(a,v)
 const t=task
 switch(a){
 case 'nav':if(v==='lib'){selectedPaper='';libTab='mine'}go(v);break
 case 'fold':collapsed=!collapsed;nav();paint();break
 case 'focus':focusMode=!focusMode;nav();paint();break
 case 'folder':go('lib',v);break
 case 'folderNew':modal('新建文件夹',field('foldername','名称'),'新建',()=>{
  let f=value('foldername');if(!f||db.folders.includes(f))throw Error('请输入不重复的文件夹名称')
  db.folders.push(f);changed(null);go('lib',f)
 });break
 case 'manage':manage(db.tasks.find(x=>x.id===v));break
 case 'new':manage();break
 case 'choose':{
  let file=await call('audio')
  if(file&&dialog.open){localFile=file;$('#filename').textContent=file.name;$('#url').value='';if(!value('title'))$('#title').value=file.name.replace(/\.[^.]+$/,'')}
  break}
 case 'removeSource':localFile={file:'',name:''};$('#filename').textContent='未选择音频';$('#url').value='';break
 case 'delete':{
  let d=db.tasks.find(x=>x.id===v)
  d.deleted=true;dialog.close();changed(d);go('lib');toast('已移入回收站');break}
 case 'trash':modal('回收站',db.tasks.filter(x=>x.deleted).map(x=>`<div class="between">${esc(x.title)}${btn('recover','恢复','link',x.id)}</div>`).join('')||'暂无已删除的训练');break
 case 'recover':db.tasks.find(x=>x.id===v).deleted=false;dialog.close();changed(null);go('lib');break
 case 'open':openTask(v);break
 case 'close':dialog.close();break
 case 'step':setStep(+v);break
 case 'submit':submitLine();break
 case 'undo':if(t.lines.length&&(!t.draft.trim()||confirm('用上一句替换正在输入的草稿？'))&&updateLines()){t.draft=t.lines.pop();changed();work()}break
 case 'analyze':analysis();break
 case 'editOriginal':if(t.paper)return editPart(t.paper,t.part,t);modal('编辑标准原文','<textarea id="standard" class="big">'+esc(t.original)+'</textarea>','保存并核对',()=>{
  if(!value('standard'))throw Error('原文不能为空')
  if(t.original!==value('standard')){t.original=value('standard');invalidate(t);changed()}
  analysis()
 });break
 case 'merged':case 'split':split=a==='split';analysis();break
 case 'play':toggle();break
 case 'rew':seek(localNow()-3);break
 case 'fwd':seek(localNow()+3);break
 case 'loop':loop();if(t.a!==null&&t.b===null)hint('loop','移动到句尾再点「设 B」，再次点击即可清除循环。');break
 case 'replay':clips([+v]);break
 case 'wrong':if(!report)return toast('请先生成对比');clips(report.rows.flatMap((row,i)=>row.some(x=>x.type!=='ok')?[i]:[]));break
 case 'ai':await analyzeAI();break
 case 'cancel':await call('cancel',t.id);break
 case 'collect':if(tour)return toast('演示完成，正式练习时可在生词本中查看。');addWord(t.vocabulary[+v]);break
 case 'forget':db.words.splice(+v,1);changed(null);book();break
 case 'manual':modal('添加生词',field('word','英文单词或短语')+field('meaning','释义'),'添加',()=>{
  const word=value('word'),meaning=value('meaning');if(!word||!meaning)throw Error('请填写单词和释义')
  addWord({word,meaning,phonetic:'',forms:''})
 });break
 case 'savePrefs':{
  const url=value('endpoint'),model=value('model')
  if(!model)throw Error('请填写模型名称')
  await call('validate',url)
  if(value('key'))await call('key',value('key'),{url})
  Object.assign(db,{url,model,name:value('name'),mode:value('mode')})
  changed(null);nav();settings();toast('设置已保存');break}
 case 'clearKey':if(confirm('确认清除此地址的 API Key？')){await call('key','',{url:value('endpoint')});$('#key').value='';keyState()}break
 case 'import':$('#backup').click();break
 case 'export':if(await call('export',JSON.stringify({schema:4,tasks:list(),words:db.words,papers:backupPapers()},null,2)))toast('备份已导出');break
 case 'restore':{
  let raw=await call('restore');if(!raw)throw Error('暂无历史快照')
  if(confirm('将最近的自动快照作为独立副本导入？当前任务会保留。')){
   let older=JSON.parse(raw);for(let x of older.tasks){x.id=uid();x.title+=' · 快照'}
   toast(importTasks(older,db));changed(null);go('lib')
  }break}
 }
}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-act]');if(el)action(el.dataset.act,el.dataset.val).catch(e=>toast(e.message))
})
document.addEventListener('input',e=>{
 let k=e.target.dataset.field
 if(task&&k){task[k]=e.target.value;if(k==='original'&&task.paper)record(task.paper).texts[task.part]=task.original;if(['final','original'].includes(k))invalidate(task);changed()}
})
$('#backup').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return
 try{
  if(f.size>10000000)throw Error('文件过大，请分批导入')
  let raw=JSON.parse((await f.text()).replace(/^\uFEFF/,''));let message=importTasks(raw,db)
  changed(null);go('lib');toast(message)
 }catch(ex){toast(ex instanceof SyntaxError?'JSON 格式有误，未更改资料库':ex.message)}
}
function theme(){document.body.dataset.theme=db.mode==='auto'?(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'):db.mode}
matchMedia('(prefers-color-scheme:dark)').onchange=()=>theme()
async function boot(){
 const raw=await call('load')
 const d=raw?JSON.parse(raw):startData()
 if(d.schema!==4||!Array.isArray(d.tasks))throw Error('资料库版本不兼容')
 db=d;db.papers??={};db.tips??={};await call('scale',String(db.uiScale||100));audio.volume=db.volume??.8;nav();render();if(!raw)changed(null);if(!db.guide3)welcome()
 const moved=sessionStorage.getItem('storageNotice')
 if(moved){sessionStorage.removeItem('storageNotice');go('settings');toast(moved)}
}
boot().catch(e=>{main.textContent='无法打开资料库。'+e.message;window.failures.push(e.message)})
