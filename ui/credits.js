'use strict'
// Public portfolio details. Keep in sync with the assembly attributes in App.cs.
const CREDITS=Object.freeze({
 author:'Aany',
 email:'ande_yang@sjtu.edu.cn',
 copyright:'Copyright © 2026 Aany',
 license:'',
 repository:''
})
function showAbout(){
 const c=CREDITS
 dialog.innerHTML=`<article class="aboutLF" aria-labelledby="aboutHeading">
  <div class="end">${btn('close',icon('close',18),'plain','','关闭')}</div>
  <img src="logo.png" alt="" width="70" height="70">
  <h2 id="aboutHeading">ListenFlow</h2>
  <small>4.0 Alpha 3.2　·　Windows x64</small>
  <p>英语精听与听写训练</p>
  <div class="creditSheet">
   <div><span>设计与开发</span><strong>${esc(c.author)}</strong></div>
   <div><span>联系作者</span>${btn('helpCopy','<span id="lfAddress">'+esc(c.email)+'</span>','link','','复制作者邮箱')}</div>
   ${c.license?'<div><span>代码许可</span><b>'+esc(c.license)+'</b></div>':''}
   ${c.repository?'<div><span>项目主页</span><b>'+esc(c.repository)+'</b></div>':''}
  </div>
  <small id="copyStatus" role="status">点击邮箱即可复制</small>
  <small class="lfCopyright">${esc(c.copyright)}</small>
 </article>`
 dialog.showModal()
}
async function copyContact(){
 const status=$('#copyStatus'),address=$('#lfAddress')
 if(!status||!address)return
 try{
  await navigator.clipboard.writeText(CREDITS.email)
  status.textContent='邮箱已复制'
 }catch{
  const r=document.createRange();r.selectNodeContents(address)
  const sel=window.getSelection();sel.removeAllRanges();sel.addRange(r)
  status.textContent='邮箱已选中，请按 Ctrl + C 复制'
 }
}