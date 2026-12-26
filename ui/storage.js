'use strict'
let audioManaging=false, audioIndex=[],storageRevision=0
function storageBytes(n){
 const i=Math.min(4,Math.max(0,Math.floor(Math.log(n||1)/Math.log(1024))))
 return (n/1024**i).toLocaleString('zh-CN',{maximumFractionDigits:i?1:0})+' '+['B','KB','MB','GB','TB'][i]
}
function examName(id){
 return id.slice(0,4)+'年'+Number(id.slice(4,6))+'月六级听力-第'+(id.endsWith('1')?'一':'二')+'套'
}
function describeRecording(f){
 const exam=CATALOG.find(p=>db.papers[p.id]?.source===f.file)
 const tasks=db.tasks.filter(t=>t.source===f.file)
 const active=tasks.find(t=>!t.deleted)
 const title=exam?examName(exam.id):active?.title||tasks[0]?.title
 const status=exam?'六级真题':active?'训练中使用':tasks.length?'回收站中使用':f.used?'快照或记录中使用':'未关联'
 const label=title||('录音-'+f.date.replace(/[ :]/g,'-')+'-'+f.file.slice(0,6))
 return {...f,label,status,unused:!exam&&!tasks.length&&!f.used}
}
async function refreshStorage(){
 const el=$('#storagePanel')
 if(!el)return
 const rev=++storageRevision
 try{
  const r=await call('storageInfo')
  if(!el.isConnected||rev!==storageRevision)return
  if(r.error)throw Error(r.path+' · '+r.error)
  const files=(r.files||[]).map(describeRecording),size=files.reduce((s,f)=>s+f.size,0)
  audioIndex=files
  const free=files.filter(f=>f.unused)
  el.innerHTML='<div class="between"><h2>音频存储</h2>'+btn('storageRefresh','刷新','link')+'</div>'+
    '<div class="diskCard"><div class="row">'+icon('folder',22)+'<strong>'+storageBytes(size)+'</strong><span>'+files.length+' 个文件</span></div>'+
    '<div class="diskPath">'+esc(r.path)+'</div></div>'+
    '<div class="row">'+btn('storageOpen','打开目录','soft')+btn('storageList','管理音频','soft')+btn('storageMove','更改位置','link')+
    (r.standard===false?btn('storageReset','恢复默认位置','link'):'')+'</div><small>'+
    (free.length?free.length+' 个未关联文件，共 '+storageBytes(free.reduce((s,f)=>s+f.size,0))+'。':'')+
    '统计下载和导入的本地副本。更改位置会一并迁移已有音频。</small>'
 }catch(e){
  if(rev===storageRevision)el.innerHTML='<h2>音频存储</h2><small class="diskPath">'+esc(e.message)+'</small>'+btn('storageRefresh','重新读取','soft')
 }
}
function showRecordings(onlyUnused=false){
 const selected=audioIndex.filter(f=>!onlyUnused||f.unused)
 dialog.innerHTML='<div class="diskSheet"><div class="between"><h2>管理音频</h2>'+btn('close',icon('close'),'plain','','关闭')+'</div>'+
  '<div class="row">'+btn('storageList','全部 '+audioIndex.length,onlyUnused?'quiet':'soft')+btn('storageUnused','未关联 '+audioIndex.filter(f=>f.unused).length,onlyUnused?'soft':'quiet')+'</div>'+
  '<div class="diskRows">'+(selected.map(f=>
   '<div class="diskRow"><div><strong>'+esc(f.label)+'</strong><small>'+f.status+' · '+esc(f.file.split('.').pop().toUpperCase())+' · '+storageBytes(f.size)+' · '+esc(f.date)+'</small>'+
   (f.unused?'<small>'+esc(f.file)+'</small>':'')+'</div><div class="row">'+btn('storageExport','导出','soft',f.file)+(f.unused?btn('storageClean','清理','danger',f.file):'')+'</div></div>'
  ).join('')||'<p class="muted">'+(onlyUnused?'没有可清理的音频。':'还没有本地音频。下载真题或导入文件后会显示在这里。')+'</p>')+
  '</div><small>仅可清理未被训练、真题、回收站或自动快照引用的文件。导出会保留库内原件。</small><div role="status" id="diskStatus"></div></div>'
 dialog.dataset.unused=String(onlyUnused)
 if(!dialog.open)dialog.showModal()
}
function storageProgress(i,total){
 const p=$('#diskProgress')
 if(!p)return
 p.max=total||1;p.value=i
 $('#diskMessage').textContent='已复制并校验 '+i+' / '+total+' 个音频'
}
dialog.addEventListener('cancel',e=>{if(audioManaging)e.preventDefault()})
async function audioAction(a,v){
 if(a==='storageRefresh')return refreshStorage()
 if(busy.size)throw Error('请等待材料获取结束，或先取消下载。')
 const moving=a==='storageMove'||a==='storageReset'
 if(moving){
  if(running.size)throw Error('请等待 AI 分析结束后再迁移。')
  if(value('key')||value('name')!==(db.name||'')||value('mode')!==db.mode||value('endpoint')!==db.url||value('model')!==db.model)
   throw Error('迁移后会刷新界面，请先保存当前设置。')
 }
 const paperExport=a==='storagePaper'
 const only=dialog.dataset.unused==='true'
 const item=audioIndex.find(f=>f.file===v)
 audioManaging=true
 try{
  if(paperExport)dialog.close()
  if(moving){
   dialog.innerHTML='<div class="diskSheet"><h2>更改音频位置</h2><div id="diskMessage" role="status">准备迁移，请保持窗口打开。</div><progress id="diskProgress"></progress></div>'
   dialog.showModal()
  }
  if(moving||a==='storageClean'||a==='storageList'||a==='storageUnused'){
   if(!await flush(true))throw Error('无法保存当前训练，操作已取消。')
  }
  if(a==='storageList'||a==='storageUnused'){
   await refreshStorage()
   if($('#storagePanel .diskCard'))showRecordings(a==='storageUnused')
   else throw Error('请检查音频目录。')
   return
  }
  if(a==='storageOpen'){await call(a);return}
  let msg=''
  if(moving){
   msg=await call(a)
   if(msg){
    // WebView2 keeps the previous virtual folder until a new page is loaded.
    sessionStorage.setItem('storageNotice',msg)
    location.reload()
    return
   }
  }
  else if(paperExport||a==='storageExport'){
   const file=paperExport?record(v).source:v,label=paperExport?examName(v):item.label
   if(await call('storageExport',file,{label}))msg='音频已导出'
  }else if(a==='storageClean'&&item?.unused){
   if(await call(a,v,{stamp:item.stamp})){
    await refreshStorage()
    if($('#storagePanel .diskCard'))showRecordings(only)
    else dialog.close()
    msg='已清理 '+storageBytes(item.size)
   }
  }
  if(dialog.open&&$('#diskStatus'))$('#diskStatus').textContent=msg||''
  else if(msg)toast(msg)
 }catch(e){
  if(dialog.open&&$('#diskStatus'))$('#diskStatus').textContent=e.message
  else toast(e.message)
 }finally{
  audioManaging=false
  if(moving){dialog.close();await refreshStorage()}
 }
}