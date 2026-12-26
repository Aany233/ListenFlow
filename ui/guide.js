'use strict'
let tour=null, tipTimer
function hint(k,msg){
 if(!db||db.tips[k]||db.muteTips||focusMode||tour||dialog.open)return
 db.tips[k]=true;changed(null)
 const tip=$('#tip')||document.body.appendChild(document.createElement('div'))
 tip.id='tip';tip.dataset.where=page;tip.innerHTML='<span>'+esc(msg)+'</span>'+btn('helpMute','不再提示','link')+btn('helpHide',icon('close',15),'plain','','关闭提示')
 clearTimeout(tipTimer);tipTimer=setTimeout(()=>tip.remove(),6800)
}
function welcome(){
 dialog.innerHTML=`<div class="welcome"><img src="logo.png" width="54" alt=""><h2>欢迎使用 ListenFlow</h2>
 <p>用一段校园对话，试试循环播放、逐句听写和错词对照。演示不会计入学习记录。</p>
 ${btn('helpStart','体验第一次精听 '+icon('arrow',16),'primary')}
 ${btn('helpSkip','暂时跳过','quiet')}<small>随时按 F1 或点击设置旁的问号重新体验。</small></div>`
 dialog.showModal()
 dialog.addEventListener('close',()=>{db.guide3=true;changed(null)},{once:true})
}
function menu(){
 $('#helpPop')?.remove()
 const box=document.body.appendChild(document.createElement('div'))
 box.id='helpPop';box.className='helpList';box.setAttribute('role','dialog');box.setAttribute('aria-label','帮助与使用指南')
 box.innerHTML='<small>帮助与使用指南</small>'+[['Start','快速上手'],['Page','当前页面指南'],['Keys','快捷键'],['FAQ','常见问题'],['News','更新记录'],['About','关于 ListenFlow'],['Mute',db.muteTips?'开启操作提示':'关闭操作提示']].map(([k,s])=>btn('help'+k,s+icon('next',15))).join('')
 const ref=$('.helpIcon').getBoundingClientRect()
 box.style.left=Math.max(14,ref.left-4)+'px'
 box.style.bottom=(ref.top?innerHeight-ref.top+8:20)+'px'
 box.querySelector('button').focus()
}
const keys=[['播放 / 暂停','Alt + P'],['前后跳转 3 秒','Alt + ← / →'],['设置 A、B 点','Alt + A，再按 Alt + B'],['清除循环','Alt + C'],['提交 / 换行','Enter / Shift + Enter'],['立即保存','Ctrl + S'],['专注模式','F11'],['使用指南','F1']]
const topics={
 home:['首页','点击最近训练继续上次的进度。点击「新建训练」选择自己的音频，或进入训练资料库的 CET-6 真题。'],
 lib:['训练资料库','在「我的训练」中管理任务，点击右侧的更多按钮修改原文或音频。切到「CET-6 真题」选择年月、收藏试卷。'],
 cet:['六级真题','选择一套试卷，获取音频与原文，或关联完整的本地录音。点播放图标可试听 15 秒，右侧「···」可以校准本篇。分篇开始后会同步到最近训练。'],
 book:['生词本','在分析页提取词汇后点击「加入生词本」，也可以在这里手动添加单词、短语与释义。'],
 stats:['学习统计','查看练习时间与听写表现。演示导览不会计时。'],
 settings:['设置','调节界面缩放、外观和模型参数。在资料与备份中导出练习记录，音频另行保存。'],
 work:['训练工作台','先通听记下主题，再进入精听逐句提交。点击波形定位，设置 A、B 点循环难句。修正听写稿后核对原文，查看错词或收藏生词。']
}
function guideInfo(a){
 const [title,txt]=topics[page==='lib'&&!folder&&libTab!=='mine'?'cet':page]||topics.home
 const info={
  helpPage:[title+'指南',txt],
  helpKeys:['快捷键','<dl class="shortcuts">'+keys.map(([l,r])=>'<div><dt>'+l+'</dt><dd>'+r+'</dd></div>').join('')+'</dl><small>光标离开输入框后也可用空格和方向键。</small>'],
  helpFAQ:['常见问题',[
   ['没有 API Key 可以训练吗？','可以。示例、本地播放、听写和原文对照都可离线使用。仅 AI 提取生词需要另行配置。'],
   ['真题下载或原文匹配失败怎么办？','点击「关联本地音频」，选择与套次一致的完整文件。原文可分篇编辑，也可用单独一行 --- 隔开七篇后导入。'],
   ['为什么开头有提示语？','默认按篇目起点切分，可能包含题目。打开每篇更多菜单，在音频上定位后重新设置起点和终点。'],
   ['在哪里查找下载的音频？','在「设置 → 音频存储」中打开目录，或点「管理音频」按名称导出。六级真题也可以从试卷右上角的「…」导出整套录音。'],
   ['换电脑如何迁移？','在设置导出 JSON 备份，另存原始音频。真题也可从试卷更多菜单导出资源包。先恢复 JSON，再导入对应资源包。']
  ].map(([q,s])=>'<details><summary>'+q+'</summary><p>'+s+'</p></details>').join('')],
  helpNews:['更新记录','<b>4.0 Alpha 3.3</b><p>新增音频存储管理，可迁移目录、导出录音和清理未关联文件。</p><b>4.0 Alpha 3.2</b><p>更新关于页面，点击邮箱可复制作者的联系方式。</p><b>4.0 Alpha 3.1</b><p>下载显示进度、速度与预计时间，连接超时可自动切换备用音源。音频与原文分别保存。</p><b>4.0 Alpha 3</b><p>新增六级真题、按篇训练、试卷收藏、离线资源包、F1 帮助和交互导览。</p><b>4.0 Alpha 2</b><p>新版图标、窗口自适应和界面缩放。</p>'],

 }[a]
 if(info){modal(info[0],'<div class="info">'+info[1]+'</div>');dialog.querySelector('.end button').textContent='知道了'}
}
const walkthrough=[
 ['.hero','从首页继续练习','最近练习会显示在这里。接下来用 A Greener Campus 演示。'],
 ['#wave','定位一句话','在波形上单击或拖动，就能回到想再听一遍的地方。'],
 ['.mid','试听和回退','点击播放，试试左侧的回退 3 秒。写字时也可以按 Alt + P。'],
 ['[data-act=loop]','循环难句','点击 A–B 记下起点，移动到句尾，再点「设 B」。第三次点击清除。'],
 ['.writer','写下你听到的句子','试着输入一句，按 Enter 提交。正式练习中，听写稿可以在下一步统一修正。'],
 ['#diff','核对听写稿','这里用一份预设听写稿演示。对照原文查看漏听、多写和替换，点击扬声器可以重听示例句。'],
 ['#words','把生词留给复习','点击「加入生词本」试试看。这里使用示例词条，正式训练时也可以手动添加。']
]
function startTour(){
 if(tour)return
 $('#tip')?.remove();if(dialog.open)dialog.close()
 stopPreview();audio.pause();keepPosition()
 if(task)changed()
 const old={task,page,folder,focusMode,collapsed,filter,split,scroll:main.scrollTop,volume:audio.volume,dom:[...main.childNodes]}
 detach();tour={old,t:startData().tasks[0],index:0}
 focusMode=false;collapsed=false;task=null;page='home';folder='';filter=split=false
 nav();render()
 $('.hero h1').textContent='A Greener Campus'
 showGuide(0)
}
function finishTour(){
 $('#toast').classList.remove('on')
 const old=tour.old
 detach();$('#guideBox')?.remove();$('.tourMark')?.classList.remove('tourMark')
 ;({task,page,folder,focusMode,collapsed,filter,split}=old)
 tour=null;audio.volume=old.volume;playingRow=-1;db.guide3=true;nav()
 if(task){render();attach()}else{main.className='regular';main.replaceChildren(...old.dom);if(page==='lib')library();if(page==='settings')keyState()}
 main.scrollTop=old.scroll;changed(null)
}
function showGuide(n){
 if(n>=walkthrough.length)return finishTour()
 $('.tourMark')?.classList.remove('tourMark')
 tour.index=n
 if(n===0){detach();task=null;page='home';nav();render();$('.hero h1').textContent='A Greener Campus'}
 else{
  const freshTask=!task
  task=tour.t;page='work';nav();main.className='workspace'
  const step=n<=3?1:n===4?2:4
  if(task.step!==step){audio.pause();clipEnd=null;queue=[];playingRow=-1}
  task.step=step
  if(step===4){task.final='Have you seen the library in campus? '+SAMPLE.lines.slice(1).join(' ');task.vocabulary=[{word:'campus',meaning:'校园',phonetic:'/ˈkæmpəs/',forms:'campuses'}]}
  work();if(freshTask)attach()
 }
 const [,title,s]=walkthrough[n],box=$('#guideBox')||document.body.appendChild(document.createElement('div'))
 box.id='guideBox';box.innerHTML=`<div class="between"><small>快速上手　${n+1} / 7</small>${btn('helpFinish','跳过','quiet')}</div><h2>${title}</h2><p>${s}</p><div class="end">${n?btn('helpPrev','上一步','quiet'):''}${btn('helpNext',n===6?'完成':'下一步','primary')}</div>`
 placeGuide()
}
function placeGuide(){
 if(!tour)return
 const target=$(walkthrough[tour.index][0]),b=$('#guideBox')
 if(!target||!b)return
 target.classList.add('tourMark');target.scrollIntoView({block:'nearest'})
 const rect=target.getBoundingClientRect(),w=b.offsetWidth,h=b.offsetHeight
 b.style.left=Math.max(14,Math.min(innerWidth-w-18,rect.left+rect.width/2-w/2))+'px'
 const top=tour.index===5?rect.top+Math.min(120,rect.height*.48):rect.bottom+h+22<innerHeight?rect.bottom+14:rect.top-h-14
 b.style.top=Math.max(10,Math.min(innerHeight-h-10,top))+'px'
}
window.addEventListener('resize',()=>requestAnimationFrame(placeGuide))
function helpAction(a){
 $('#helpPop')?.remove();$('#tip')?.remove()
 switch(a){
  case 'helpAbout':return showAbout()
  case 'helpCopy':return copyContact()
  case 'helpMenu':if(tour)return finishTour();return menu()
  case 'helpSkip':dialog.close();db.guide3=true;changed(null);break
  case 'helpStart':startTour();break
  case 'helpMute':db.muteTips=!db.muteTips;changed(null);toast(db.muteTips?'操作提示已关闭':'操作提示已开启');break
  case 'helpPrev':showGuide(tour.index-1);break
  case 'helpNext':showGuide(tour.index+1);break
  case 'helpFinish':finishTour();break
  default:guideInfo(a)
 }
}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#helpPop,.helpIcon'))$('#helpPop')?.remove()},true)
document.addEventListener('click',e=>{
 if(tour&&!e.target.closest('#guideBox,.tourMark')){e.preventDefault();e.stopImmediatePropagation()}
 else if(e.target.closest('.helpIcon')&&$('#helpPop')){$('#helpPop').remove();e.stopImmediatePropagation()}
},true)
document.addEventListener('keydown',e=>{
 if(e.key==='F1'||e.key==='Escape'&&(tour||$('#helpPop'))){
  e.preventDefault();e.stopImmediatePropagation()
  if(dialog.open)return
  if(tour)return finishTour()
  if($('#helpPop'))$('#helpPop').remove();else menu()
 }else if(tour&&e.key==='F11'){e.preventDefault();e.stopImmediatePropagation()}
},true)
