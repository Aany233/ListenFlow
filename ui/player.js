let peaks=[],generation=0,loaded=false,clipEnd=null,queue=[],raf=0
const srcPath=s=>isURL(s)||s==='sample.wav'?s:'https://audio.listenflow.test/'+s
const offset=(t=task)=>t?.from||0
const localNow=()=>Math.max(0,Math.min(task?.duration||Infinity,audio.currentTime-offset()))
function player(){
 let t=task
 if(!t.source)return '<div class="noAudio">'+btn('manage',icon('plus')+' 添加音频','soft',t.id)+'</div>'
 return `<div class="player"><canvas id="wave" aria-label="播放进度" title="单击或拖动定位"></canvas>
 <div class="controls"><div class="row"><small id="time"></small><select id="rate" title="播放速度">
 ${[0.5,0.75,0.85,1,1.25,1.5,1.75,2].map(v=>`<option value="${v}" ${t.rate===v?'selected':''}>${v}×</option>`).join('')}</select>
 ${btn('loop',icon('repeat',16)+' A–B','quiet','', '依次设置起点、终点、清除循环')}</div>
 <div class="row mid">${btn('rew',icon('rew',27),'','','后退 3 秒')+btn('play',icon('play',24),'round','','播放 / 暂停')+btn('fwd',icon('fwd',27),'','','前进 3 秒')}</div>
 <div class="row vol">${icon('sound',18)}<input id="vol" type="range" min="0" max="1" step=".01" value="${audio.volume}" aria-label="音量"></div></div></div>`
}
function detach(){audio.onerror=null;audio.onloadedmetadata=null;generation++;loaded=false;audio.pause();audio.removeAttribute('src');audio.load();peaks=[];clipEnd=null;queue=[];cancelAnimationFrame(raf)}
function attach(){
 detach()
 if(!task?.source)return
 let t=task,gen=generation,src=srcPath(t.source)
 audio.src=src;audio.playbackRate=t.rate
 audio.onloadedmetadata=()=>{
  if(generation!==gen)return
  t.duration=Number.isFinite(audio.duration)?Math.max(0,Math.min(t.to||Infinity,audio.duration)-offset(t)):0
  if(t.paper&&!t.duration)return toast('分段超出音频时长，请返回试卷校准。')
  loaded=true;audio.playbackRate=t.rate
  if(!t.duration||t.pos>=t.duration-.15)t.pos=0
  audio.currentTime=offset(t)+t.pos
  changed();paint()
 }
 audio.onerror=()=>{if(gen===generation)toast('音频无法播放，请在右上角「更多」中重新关联。')}
 audio.load()
 if(!isURL(src)||src.startsWith('https://audio.listenflow.test/'))waveform(src,gen)
}
async function waveform(url,gen){
 let c
 try{
  if(task.duration>2700)return
  let res=await fetch(url)
  if(+res.headers.get('Content-Length')>55000000)return
  let buf=await res.arrayBuffer()
  if(buf.byteLength>55000000||gen!==generation)return
  c=new OfflineAudioContext(1,1,12000)
  let raw=(await c.decodeAudioData(buf)).getChannelData(0)
  if(gen!==generation)return
  if(task.paper)raw=raw.subarray(Math.round(offset()*12000),Math.round(task.to*12000))
  let stride=Math.max(1,Math.floor(raw.length/420)),v=[]
  for(let i=0;i<raw.length;i+=stride){let p=0;for(let j=i;j<i+stride&&j<raw.length;j+=2)p=Math.max(p,Math.abs(raw[j]));v.push(p)}
  let max=Math.max(.001,...v);peaks=v.map(x=>Math.pow(x/max,.68));paint()
 }catch{}
}
function paint(){
 const cv=$('#wave'),t=task
 if(!cv||!t)return
 let w=cv.clientWidth,h=cv.clientHeight,r=devicePixelRatio,d=t.duration||1,p=t.pos/d
 cv.width=w*r;cv.height=h*r
 const g=cv.getContext('2d');g.scale(r,r)
 const x=w*p
 if(t.b!==null){g.fillStyle='#0884ff17';g.fillRect(w*t.a/d,19,w*(t.b-t.a)/d,h-20)}
 const cnt=Math.floor(w/4)
 for(let i=0;i<cnt;i++){
  const a=peaks.length?peaks[Math.floor(peaks.length*i/cnt)]:0
  const hh=Math.max(3,a*(h-23));g.fillStyle=i/cnt<p?'#087dff':'#a3aebe88';g.fillRect(i*4,(h+16-hh)/2,2.35,hh)
 }
 g.fillStyle='#768290';g.fillRect(x,18,1.5,h-21)
 ;[t.a,t.b].forEach((at,i)=>{if(at!==null){let xx=w*at/d;g.fillStyle='#087dff';g.font='bold 13px Segoe UI';g.fillText(i?'B':'A',Math.min(w-10,Math.max(0,xx-4)),13);g.fillRect(xx,17,1.4,h-17)}})
 $('#time').textContent=tm(t.pos)+' / '+tm(t.duration)
 const loop=$('[data-act=loop]');loop.classList.toggle('link',t.a!==null)
 loop.innerHTML=icon('repeat',15)+(t.b!==null?' 清除':t.a===null?' A–B':' 设 B')
 const play=$('[data-act=play]');if(play)play.innerHTML=icon(audio.paused?'play':'pause',22)
}
function bindPlayer(){
 paint()
 if(!$('#wave'))return
 $('#vol').oninput=e=>{audio.volume=+e.target.value;if(!tour){db.volume=audio.volume;changed(null)}}
 $('#rate').onchange=e=>{audio.playbackRate=task.rate=+e.target.value;changed()}
 function jump(e){if(loaded)seek(e.offsetX/e.target.clientWidth*task.duration)}
 $('#wave').onpointerdown=e=>{e.target.setPointerCapture(e.pointerId);jump(e)}
 $('#wave').onpointermove=e=>{if(e.buttons===1)jump(e)}
}
function keepPosition(){if(task&&loaded)task.pos=localNow()}
function seek(v){
 if(!loaded||!task)return
 task.pos=Math.min(task.duration,Math.max(0,v));audio.currentTime=offset()+task.pos
 paint();changed()
}
function toggle(){
 if(!task?.source||!loaded)return toast('请先加载可播放的音频')
 if(!audio.paused){audio.pause();return}
 if(task.duration&&localNow()>=task.duration-.04)seek(0)
 if(task.b!==null&&task.step!==4&&(localNow()<task.a||localNow()>=task.b))seek(task.a)
 audio.play().catch(()=>toast('播放失败，请检查音源'))
}
function loop(){
 if(!loaded)return toast('请先加载音频')
 if(task.b!==null){task.a=task.b=null;toast('已清除循环')}
 else if(task.a===null){task.a=localNow();toast('起点 '+task.a.toFixed(1)+' 秒，移动到结尾后再设 B')}
 else if(localNow()>task.a+.1){task.b=localNow();toast('循环 '+task.a.toFixed(1)+' – '+task.b.toFixed(1)+' 秒');seek(task.a)}
 else return toast('B 点需要晚于 A 点')
 changed();paint()
}
function limitPlayback(){
 if(audio.paused||!loaded||!task||audio.seeking)return false
 if(task.step!==4&&task.b!==null&&localNow()>=task.b){audio.currentTime=offset()+task.a;return false}
 if(clipEnd!==null&&localNow()>=clipEnd-.025){nextClip();return true}
 if(task.paper&&localNow()>=task.duration-.012){audio.pause();seek(task.duration);return true}
 return false
}
audio.ontimeupdate=limitPlayback
function tick(){
 if(audio.paused||!task)return
 if(limitPlayback())return
 keepPosition();paint();raf=requestAnimationFrame(tick)
}
function clips(indices){
 if(!task.sample||task.original!==SAMPLE.lines.join('\n'))return toast('这份材料没有逐句时间戳，请用播放器设置 A/B 循环。')
 if(!indices.length)return toast('暂无可重听的错句')
 if(!loaded)return toast('请稍等音频加载')
 if(!audio.paused&&playingRow===indices[0]){audio.pause();playingRow=-1;drawDiff();return}
 queue=indices.slice();nextClip()
}
function nextClip(){
 audio.pause();clipEnd=null;playingRow=queue.shift()??-1
 if(playingRow>=0){
  let i=playingRow;clipEnd=SAMPLE.times[i+1]??task.duration
  seek(SAMPLE.times[i]);audio.play().catch(()=>toast('音频播放失败'))
 }
 if($('#diff')){drawDiff();$('[data-row="'+playingRow+'"]')?.scrollIntoView({block:'nearest'})}
}
audio.onplay=()=>{cancelAnimationFrame(raf);tick()}
audio.onpause=()=>{if(!audio.paused)return;cancelAnimationFrame(raf);keepPosition();paint();if(task&&loaded)changed()}
audio.onended=()=>{if(!task)return;if(clipEnd!=null)nextClip();else if(task.b!=null&&task.step!==4){seek(task.a);toggle()}}
window.addEventListener('resize',paint)
document.addEventListener('keydown',e=>{
 if(!task||dialog.open||e.isComposing||e.target.closest("#guideBox,#helpPop"))return
 const editing=e.target.matches('input,textarea,select')
 let code=e.code
 if(code==='Enter'&&e.target.dataset.field==='draft'&&!e.shiftKey){e.preventDefault();submitLine();return}
 if(e.ctrlKey&&code==='KeyS'){e.preventDefault();flush(true);return}
 if(code==='F11'){e.preventDefault();action('focus');return}
 if(code==='Escape'&&focusMode){action('focus');return}
 if(e.altKey&&code==='KeyC'){task.a=task.b=null;paint();changed();return}
 if(task.step===4||editing&&!e.altKey||e.ctrlKey||e.metaKey)return
 const cmd={Space:'play',ArrowLeft:'rew',ArrowRight:'fwd',KeyP:'play',KeyA:'loop',KeyB:'loop'}[code]
 if(!cmd||(!e.altKey&&code.startsWith('Key')))return
 e.preventDefault();action(cmd)
})
setInterval(()=>{
 if(tour||!task||dialog.open||document.hidden||(!document.hasFocus()&&audio.paused))return
 if(audio.paused&&Date.now()-activity>90000)return
 task.seconds++;db.days[day()]=(db.days[day()]||0)+1
 if(task.seconds%5===0)changed()
},1000)
let activity=Date.now()
for(let e of ['keydown','pointerdown','input'])window.addEventListener(e,()=>activity=Date.now())
