'use strict';
function uid(){return crypto.randomUUID()}
function fresh(title,folder='英语六级'){
 return {id:uid(),title,folder,date:new Date().toISOString(),step:1,notes:'',lines:[],draft:'',final:'',original:'',vocabulary:[],source:'',audioName:'',pos:0,duration:0,a:null,b:null,rate:1,updated:Date.now(),seconds:0,deleted:false}
}
function startData(){
 const t=fresh('A Greener Campus');
 Object.assign(t,{sample:true,source:'sample.wav',audioName:'示例朗读 · 8 句',original:SAMPLE.lines.join('\n'),duration:36.77})
 return {schema:4,tasks:[t],folders:['英语六级','BBC Learning English','TED Talks'],words:[],url:'https://api.deepseek.com',model:'deepseek-flash',mode:'light',days:{}}
}
const safeMedia=s=>typeof s=='string'&&(/^[0-9a-f]{32}\.(mp3|wav|m4a|aac|ogg|opus|flac|webm|mp4)$/i.test(s)||s==='sample.wav'||isURL(s))?s:''
function isURL(s){try{const u=new URL(s);return /^https?:$/.test(u.protocol)&&!u.username&&!u.password}catch{return false}}
const str=x=>typeof x==='string'?x:''
const num=x=>Number.isFinite(x)&&x>=0?x:0
function vocab(arr){
 if(!Array.isArray(arr))throw Error('缺少词汇列表')
 return arr.map(v=>{
  if(!str(v?.word).trim()||!str(v?.meaning).trim())throw Error('词汇格式有误')
  return {word:v.word,meaning:v.meaning,phonetic:str(v.phonetic),forms:str(v.forms)}
 })
}
function importTasks(input,db){
 const arr=Array.isArray(input)?input:input?.tasks
 if(!Array.isArray(arr))throw Error('请选择 ListenFlow 或旧版训练备份')
 const ids=new Set(db.tasks.map(x=>String(x.id))),added=[]
 let skip=0
 for(const r of arr){
  if(!r||typeof r!=='object'||!str(r.title).trim()||(!Array.isArray(r.lines)&&!Array.isArray(r.step2Sentences))){skip++;continue}
  const id=String(r.id??uid())
  if(!/^[\w-]{1,90}$/.test(id)||ids.has(id)){skip++;continue}
  const t=fresh(r.title,str(r.folder)||'英语六级')
  const source=safeMedia(r.source||r.audioUrl)
  const lines=(r.lines||r.step2Sentences).filter(x=>typeof x==='string')
  Object.assign(t,{id,lines,date:str(r.date)||t.date,step:Math.max(1,Math.min(4,Math.floor(num(r.step||r.currentStep))||1)),notes:str(r.notes??r.step1Text),final:str(r.final??r.step3Text),draft:str(r.draft),original:str(r.original??r.standardText),source,sample:source==='sample.wav',audioName:str(r.audioName),pos:num(r.pos),duration:num(r.duration),rate:[0.5,0.75,0.85,1,1.25,1.5,1.75,2].includes(r.rate)?r.rate:1,seconds:num(r.seconds),updated:num(r.updated)||Date.parse(r.date)||Date.now()})
  if(typeof r.a==='number'&&r.a>=0&&r.b>r.a&&Number.isFinite(r.b)){t.a=r.a;t.b=r.b}
  try{t.vocabulary=vocab(r.vocabulary)}catch{}
  if(typeof CATALOG!=='undefined'&&CATALOG.some(p=>p.id===r.paper)&&Number.isInteger(r.part)&&r.part>=0&&r.part<7&&num(r.to)>num(r.from)){
   Object.assign(t,{paper:r.paper,part:r.part,from:num(r.from),to:num(r.to),sample:false,source:''})
  }
  added.push(t);ids.add(id)
 }
 let words=[]
 if(Array.isArray(input?.words))for(const w of input.words){try{let item=vocab([w])[0];if(!db.words.some(q=>q.word===item.word)&&!words.some(q=>q.word===item.word))words.push(item)}catch{}}
 const restored=typeof restorePapers==='function'?restorePapers(input.papers,added):0
 if(!added.length&&!words.length&&!restored)throw Error('没有可新增的任务或生词，数据可能重复或格式不符。')
 db.tasks.push(...added);db.words.push(...words)
 db.folders=[...new Set([...db.folders,...added.map(t=>t.folder)])]
 return (restored?'已恢复 '+restored+' 套材料，':'')+'已导入 '+added.length+' 个任务、'+words.length+' 个生词，跳过 '+skip+' 项'
}
// Alignment is over word tokens. Keep the original strings for punctuation and case.
function tokens(s){
 let out=[],last=0
 for(const m of s.matchAll(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu)){
  let raw=m[0];out.push({raw,key:raw.toLowerCase().replace(/’/g,"'"),before:s.slice(last,m.index),end:m.index+raw.length});last=m.index+raw.length
 }
 for(let i=0;i<out.length;i++){
  let next=out[i+1]?.before??s.slice(last)
  out[i].after=next.trim()
  out[i].break=/[.!?。！？\n]/.test(next)
 }
 return out
}
function align(user,original){
 const u=tokens(user),s=tokens(original),m=u.length,n=s.length
 if(!n||!m)throw Error('请先填写听写稿和标准原文')
 if((m+1)*(n+1)>32000000||m+n>25000)throw Error('材料过长，请分段训练。')
 const trace=new Uint8Array((m+1)*(n+1))
 let prev=Uint32Array.from({length:n+1},(_,i)=>i),row=new Uint32Array(n+1)
 for(let i=1;i<=m;i++){
  row[0]=i
  for(let j=1;j<=n;j++){
   const diag=prev[j-1]+(u[i-1].key===s[j-1].key?0:1)
   const add=prev[j]+1,miss=row[j-1]+1
   let code=diag<=miss&&diag<=add?0:miss<add?1:2
   trace[i*(n+1)+j]=code
   row[j]=code===0?diag:code===1?miss:add
  }
  ;[prev,row]=[row,prev]
 }
 let ops=[],count={ok:0,miss:0,sub:0,extra:0}
 for(let i=m,j=n;i||j;){
  let k=i===0?1:j===0?2:trace[i*(n+1)+j]
  let a=k===1?null:u[--i],b=k===2?null:s[--j]
  let type=!a?'miss':!b?'extra':a.key===b.key?'ok':'sub'
  ops.push({type,a,b});count[type]++
 }
 let rows=[],line=[]
 for(let op of ops.reverse()){line.push(op);if(op.b?.break){rows.push(line);line=[]}}
 if(line.length)rows.push(line)
 return {...count,rows,n,score:Math.round(count.ok/n*1000)/10,wer:Math.round(prev[n]/n*1000)/10}
}