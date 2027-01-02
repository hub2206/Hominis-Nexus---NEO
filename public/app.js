import {escapeHTML as esc, parseChapter, roman} from './book.js'
import {icon} from './icons.js'

const $ = selector=>document.querySelector(selector)
const main=$('#main'),modal=$('#modal')
const offline=window.HN_OFFLINE
// The Pages entry lists the released chapters. Node and offline builds use their own data.
const pages=document.documentElement.dataset.pages
const asset=path=>offline?.assets[path]||(pages?'public/'+path:path)
const image=name=>asset('art/'+name+'.webp')
const get=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('hn.'+key))??fallback}catch{return fallback}}
function save(key,value){try{localStorage.setItem('hn.'+key,JSON.stringify(value))}catch{}}
const count=n=>String(n).padStart(2,'0')
const label=id=>'Chương '+roman(id)
const href=id=>'#chuong-'+id
const links=[['trang-chu','Trang chủ'],['muc-luc','Mục lục'],['minh-hoa','Minh họa'],['gioi-thieu','Về tác phẩm']]
const btn=(name,title,action=name,extra='')=>`<button class="icon" aria-label="${title}" title="${title}" data-action="${action}" ${extra}>${icon(name)}</button>`
const route=()=>location.hash.slice(1)||'trang-chu'
const state={books:[],gallery:[],current:null,marks:get('marks',[]),list:get('list',false),light:get('light',false),size:get('size',21)}
function load(rows) {
  state.books=rows.map(r=>({...r,...parseChapter(r.source)}))
  state.gallery=state.books.flatMap(b=>b.pics.map(p=>({...p,id:b.id})))
}
const book=id=>state.books.find(b=>b.id===Number(id))
const last=()=>state.books.at(-1)
async function pagesBook(){
  const ids=pages.trim().split(/\s+/)
  const book=await Promise.all(ids.map(async (file,i)=>{
    const id=Number(file)
    if(!Number.isSafeInteger(id)||id<=Number(ids[i-1]??0)||file!==count(id))throw Error('Thứ tự chương không hợp lệ.')
    const response=await fetch('chapters/'+file+'.md')
    if(!response.ok)throw Error('Không tải được chương '+file)
    return {id,source:await response.text()}
  }))
  return {book}
}

async function api(path,data){
  const result=await fetch('/api/'+path,data?{method:'POST',headers:{'Content-Type':'application/json','X-HN':'1'},body:JSON.stringify(data)}:{cache:'no-store'})
  const obj=await result.json()
  if(!result.ok) throw Error(obj.error)
  return obj
}
function settings(){
  document.body.classList.toggle('light',state.light)
  document.documentElement.style.setProperty('--size',state.size+'px')
}
let timer
function notify(message){
  clearTimeout(timer)
  $('#notice').textContent=message
  timer=setTimeout(()=>$('#notice').textContent='',2800)
}
function dialog(title,html,kind=''){
  modal.className=kind
  modal.innerHTML=`<div class="dialog-head"><h2 id="dialogTitle">${esc(title)}</h2>${btn('close','Đóng')}</div>${html}`
  if(!modal.open)modal.showModal()
  modal.scrollTop=0
  modal.querySelector('[autofocus]')?.focus()
}
function nav(){
  const current=state.current
  $('#header').innerHTML=`<div class="wrap bar">
    <a class="brand" href="#trang-chu"><img alt="" src="${asset('mark.svg')}">Hominis Nexus</a>
    <nav>${links.map(([id,text])=>`<a href="#${id}" ${route()===id?'aria-current="page"':''}>${text}</a>`).join('')}</nav>
    <div class="tools">
      ${current?`<button class="type" data-action="type" title="Cỡ chữ">Aa</button>`:''}
      ${btn('search','Tìm kiếm')}
      ${current?mark(current.id):btn('bookmark','Đã lưu','saved',state.marks.length?'data-full':'')}
      <i></i>${btn(state.light?'moon':'sun',state.light?'Giao diện tối':'Giao diện sáng','theme')}
      ${current?btn('list','Trong chương','index'):btn('menu','Điều hướng','menu')}
    </div></div>${current?'<div class="progress"></div>':''}`
}
function mark(id){
  const on=state.marks.includes(id)
  return btn('bookmark',on?'Bỏ lưu chương':'Lưu chương','mark',`data-id="${id}" aria-pressed="${on}"`)
}
function home(){
  const lastRead=get('last',null)
  const resume=book(lastRead?.id)&&lastRead.index>0
  return `<section class="hero">
    <div class="wrap">
      <div class="eyebrow"><span></span>${icon('star')}Tiểu thuyết giả tưởng</div>
      <h1>Hominis <em>Nexus</em></h1>
      <p>Con người tạo ra NEO để tìm câu trả lời.<br>Rồi một ngày, NEO bắt đầu tự đặt câu hỏi.</p>
      <div class="actions"><a class="primary" href="${resume?href(lastRead.id)+'-p'+lastRead.index:href(1)}">${icon('book')}${resume?'Đọc tiếp · '+roman(lastRead.id):'Bắt đầu đọc'}${icon('arrow')}</a>
      <a class="secondary" href="#muc-luc">${icon('list')} Mục lục</a></div>
    </div>
  </section>
  <section class="wrap chapters" id="contents">
    <div class="section-title"><h2>Chương truyện</h2><div class="views">
    ${btn('grid','Dạng lưới','grid','aria-pressed="'+!state.list+'"')}${btn('list','Dạng danh sách','list','aria-pressed="'+state.list+'"')}</div></div>
    <div class="cards ${state.list?'rows':''}">${state.books.map(card).join('')}</div>
  </section>`
}
function card(b){
  return `<article class="card"><a href="${href(b.id)}">
    <img src="${image(b.pics[0]?.name||'cover')}" alt="">
    <div><div class="eyebrow">${label(b.id)}</div><h3>${esc(b.title)}</h3>
    </div></a>${mark(b.id)}</article>`
}
function contents(books){
  return books.map(b=>`<div class="toc-row"><a href="${href(b.id)}"><span class="eyebrow">${label(b.id)}</span>${esc(b.title)}${icon('next')}</a>${mark(b.id)}</div>`).join('')
}
function inline(text){
  const pattern=/\*([^*]+)\*|\[([^\]]+)\]\((https:\/\/[^\s)]+)\)|\[\^(\d+)\]/g
  let html='',start=0
  for(const m of text.matchAll(pattern)){
    html+=esc(text.slice(start,m.index))
    if(m[1])html+='<em>'+esc(m[1])+'</em>'
    else if(m[2]){
      const caption=esc(m[2]).replace(/\*([^*]+)\*/g,'<em>$1</em>')
      html+='<a href="'+esc(m[3])+'" rel="noopener noreferrer" target="_blank">'+caption+' ↗</a>'
    }else html+='<sup><button data-action="note" data-id="'+m[4]+'" aria-label="Chú thích '+m[4]+'">'+m[4]+'</button></sup>'
    start=m.index+m[0].length
  }
  return html+esc(text.slice(start))
}
function fig(p,id){
  const ix=state.gallery.findIndex(g=>g.id===id&&g.index===p.index&&g.name===p.name)
  return `<figure><button ${ix<0?'disabled':'data-action="art" data-id="'+ix+'"'}><img src="${image(p.name)}" ${['ledger','debate'].includes(p.name)?'data-wide':''} alt="${esc(p.text.split('.')[0])}"></button>${p.text.includes('. ')?'<figcaption>'+esc(p.text.slice(p.text.indexOf('. ')+2))+'</figcaption>':''}</figure>`
}
function article(b){
  return `<article class="reader"><div class="title-block"><a href="#muc-luc" class="eyebrow">${label(b.id)}</a>
   <h1>${esc(b.title)}</h1></div>
   <div class="prose">${b.blocks.map((p,i)=>`<div id="p${i}" class="block">${p.type==='figure'?fig(p,b.id):`<${p.type}>${inline(p.text)}</${p.type}>`}</div>`).join('')}</div>
   <div class="end">${icon('star')}</div>
   ${Object.keys(b.notes).length?`<details><summary>Chú thích & tư liệu</summary>${Object.entries(b.notes).map(([i,t])=>`<p><b>[${i}]</b> ${inline(t)}</p>`).join('')}</details>`:''}
   </article>`
}
function read(b){
  const index=state.books.indexOf(b)
  const previous=state.books[index-1],next=state.books[index+1]
  return `<div class="reading">${article(b)}
    <div class="reader-nav"><a href="${previous?href(previous.id):'#trang-chu'}">${icon('left')}${previous?label(previous.id):'Trang chủ'}</a>
    <button data-action="index" title="Mục lục">${icon('list')} Mục lục</button>
    <a href="${next?href(next.id):'#minh-hoa'}">${next?label(next.id):'Minh họa'}${icon('arrow')}</a></div>
    <div class="float-tools">${btn('list','Trong chương','index')}${btn('up','Đầu chương','top')}</div></div>`
}
function gallery(){
  return `<section class="wrap sub"><h1>Minh họa</h1>
    <div class="gallery">${state.gallery.map((p,i)=>`<button data-action="art" data-id="${i}"><img src="${image(p.name)}" alt="${esc(p.text)}"><span class="eyebrow">${label(p.id)}</span>${esc(p.text.split('.')[0])}</button>`).join('')}</div></section>`
}
function art(i){
  const p=state.gallery[i]
  dialog(label(p.id),`
    <img src="${image(p.name)}" alt="${esc(p.text)}">
    <p>${esc(p.text)}</p><div class="art-nav">${btn('back','Tranh trước','previous')}<a href="${href(p.id)}-p${p.index}">Đọc đoạn này ${icon('arrow')}</a>${btn('next','Tranh sau','next')}</div>`,'art')
  modal.dataset.index=i
}
function about(){
  return `<section class="reader sub"><div class="eyebrow">Về tác phẩm</div><h1>Hominis Nexus</h1>
    <div class="prose"><p>Ban đầu, con người xác định điều gì cần được biết. NEO tìm câu trả lời. Về sau, NEO tự xác định những điều nó cần biết ở con người.</p>
    <p><em>Hominis Nexus</em> đặt một trí tuệ nhân tạo có mục đích riêng vào giữa những sự kiện có thật. Từ đó, lịch sử của NEO dần tách khỏi lịch sử của chúng ta.</p>
    <h2>Ranh giới của hư cấu</h2>
    <p>NEO, sự can thiệp của nó vào đại dịch, các vật chủ và những thử nghiệm trong truyện là hư cấu. Các mốc lịch sử và kiến thức về giác quan có chú thích đánh số trong bài và danh mục tư liệu cuối mỗi chương.</p>
    <h2>Cảm hứng và minh họa</h2>
    <p>Tiền đề đảo vai NEO lấy cảm hứng từ phim <em>The Matrix</em> (1999) của Lana và Lilly Wachowski. Phần văn bản được biên tập với sự hỗ trợ của AI. Bìa và các minh họa được tạo bằng AI riêng cho ấn bản này, gợi lại kỹ thuật khắc đồng và tranh minh giải khoa học cổ. Chúng mang tính ẩn dụ, không phải hình ảnh tư liệu.</p></div>
    <a class="primary" href="#chuong-1">${icon('book')} Bắt đầu đọc</a></section>`
}
function search(){
  dialog('Tìm trong sách','<input id="query" placeholder="Tên chương, từ khóa…" aria-label="Từ khóa" autofocus><div id="results"></div>')
  const plain=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replaceAll('đ','d')
  const input=$('#query')
  input.oninput=()=>{
    const q=plain(input.value.trim())
    const hits=[]
    if(q) for(const b of state.books){
      for(const [i,p] of [{text:b.title},...b.blocks].entries()){
        const pos=plain(p.text).indexOf(q)
        if(pos<0)continue
        const start=Math.max(0,pos-45),end=pos+q.length+75
        hits.push(`<a href="${href(b.id)}${i?'-p'+(i-1):''}"><small>${label(b.id)}</small>${start?'…':''}${esc(p.text.slice(start,pos))}<mark>${esc(p.text.slice(pos,pos+q.length))}</mark>${esc(p.text.slice(pos+q.length,end))}${p.text.length>end?'…':''}</a>`)
      }
    }
    $('#results').innerHTML=q?(hits.length?`<p>${hits.length} kết quả</p>`+hits.join(''):'<p>Không tìm thấy kết quả.</p>'):contents(state.books)
  }
  input.oninput()
}
function jump(i){
  const target=$('#p'+i)
  if(target)target.scrollIntoView({block:'start'})
}
function render(){
  modal.close()
  const r=route(),match=/^chuong-(\d+)(?:-p(\d+))?$/.exec(r)
  const current=state.current=match&&book(match[1])
  document.title=(current?current.title:links.find(l=>l[0]===r)?.[1]||'Trang chủ')+' — Hominis Nexus'
  nav()
  main.innerHTML=current?read(current):r==='minh-hoa'?gallery():r==='gioi-thieu'?about():home()
  window.scrollTo(0,0)
  if(r==='muc-luc')$('#contents').scrollIntoView()
  if(match?.[2]) document.fonts.ready.then(()=>{if(route()===r)jump(match[2])})
  updateReading()
}
function updateReading(){
  if(!state.current)return
  $('.progress').style.width=(100*scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight))+'%'
  const line=document.elementFromPoint(innerWidth/2,Math.min(innerHeight/3,200))?.closest('.block')
  if(line)save('last',{id:state.current.id,index:Number(line.id.slice(1))})
}

async function admin(){
  if(offline)return
  if(pages){
    const base='https://github.com/hub2206/Hominis-Nexus---NEO/edit/main/chapters/'
    dialog('Bàn biên tập','<p>Chọn chương để sửa trên GitHub. Cần tài khoản có quyền ghi vào kho sách để xuất bản.</p>'+
      state.books.map(b=>`<a class="section-link" href="${base}${count(b.id)}.md" target="_blank" rel="noopener noreferrer">${label(b.id)} · ${esc(b.title)} ↗</a>`).join(''))
    return
  }
  const info=await api('book')
  if(info.ownerURL){location.assign(info.ownerURL);return}
  if(!info.enabled){dialog('Bàn biên tập','<p>Máy chủ hiện ở chế độ chỉ đọc.</p>');return}
  load(info.book)
  if(info.editor)return editor()
  dialog('Bàn biên tập',`<form id="login">
    <label>Mã truy cập<input type="password" name="code" autocomplete="current-password" required autofocus></label>
    ${info.needsKey?'<label>Khóa chủ sở hữu · chỉ cần trên thiết bị mới<input type="password" name="key" required autocomplete="off"></label><p>Chỉ đăng nhập trên thiết bị của bạn. Thiết bị sẽ được ghi nhớ trong 90 ngày.</p>':''}
    <p role="alert"></p><button class="primary">Đăng nhập</button></form>`)
  $('#login').onsubmit=async e=>{
    e.preventDefault()
    const form=e.target
    try{
      await api('login',Object.fromEntries(new FormData(form)))
      editor()
    }catch(error){form.querySelector('[role=alert]').textContent=error.message}
  }
}
let draft
function dirty(){return modal.open && modal.className==='editor' && $('#source').value!==draft.source}
function canLeave(){return !dirty()||confirm('Bỏ những thay đổi chưa xuất bản?')}
function editor(id=state.current?.id||1){
  const b=book(id)||{source:'# \n\n',id,revision:-1}
  draft=b
  dialog('Bàn biên tập',`
    <div class="edit-tools"><select aria-label="Chọn chương" id="chapter">
    ${Array.from({length:last().id},(_,i)=>{
      const c=book(i+1)
      return `<option value="${i+1}">${c?label(c.id)+' · '+esc(c.title):'+ Thêm '+label(i+1)}</option>`
    }).join('')}
    <option value="${last().id+1}">+ Thêm chương</option></select>
    <button id="preview">Xem trước</button><button id="publish" class="primary">Xuất bản</button></div>
    <details><summary>Hướng dẫn trình bày</summary><p>Dòng đầu: # Tên chương. Mỗi đoạn một dòng. Dùng ## cho mục, ### cho mục nhỏ, &gt; cho trích dẫn, *chữ nghiêng*. Chèn [^1] rồi ghi [^1]: nội dung ở cuối. Tranh dùng cú pháp ![Chú thích](art/eye.webp) với ảnh có sẵn trong sách.</p></details>
    <textarea id="source" aria-label="Bản thảo" spellcheck="false"></textarea><div id="review" hidden></div>
    <div role="alert" id="status"></div><div class="edit-tools">
    <button id="history" ${b.revision===-1?'disabled':''}>Lịch sử</button>
    <button id="download">Tải bản thảo</button>
    <button id="leave">Đăng xuất</button></div><div id="versions"></div>`,'editor')
  const input=$('#source'),select=$('#chapter'),review=$('#review'),status=$('#status')
  select.value=id
  input.value=b.source
  select.onchange=()=>canLeave()?editor(Number(select.value)):select.value=id
  function preview(on){
    status.textContent=''
    if(on) {
      try {review.innerHTML=article({...parseChapter(input.value),id})}
      catch(e){status.textContent=e.message;return}
      review.querySelectorAll('button,a').forEach(el=>{el.disabled=true;el.removeAttribute('href')})
    }
    input.hidden=on
    review.hidden=!on
    $('#preview').textContent=on?'Sửa tiếp':'Xem trước'
  }
  $('#preview').onclick=()=>preview(!input.hidden)
  $('#publish').onclick=async()=>{
    try{
      const title=parseChapter(input.value).title
      if(!confirm('Xuất bản “'+title+'” cho tất cả độc giả?'))return
      const info=await api('publish',{id,revision:b.revision,source:input.value})
      load(info.book)
      modal.close()
      if(route()==='chuong-'+id)render()
      else location.hash=href(id)
      notify('Đã xuất bản '+label(id))
    }catch(e){status.textContent=e.message}
  }
  $('#leave').onclick=async()=>{
    if(!canLeave())return
    await api('logout',{forget:confirm('Quên thiết bị này khi đăng xuất?')})
    modal.close()
  }
  $('#download').onclick=()=>{
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([input.value],{type:'text/markdown'}))
    a.download=count(id)+'.md';a.click();URL.revokeObjectURL(a.href)
  }
  $('#history').onclick=async()=>{
    try{
      const rows=await api('history',{id})
      $('#versions').innerHTML='<p>Chọn một phiên bản để đưa vào ô soạn thảo. Chỉ khi xuất bản, nội dung mới thay đổi.</p>'+rows.map(row=>`<button data-rev="${row.revision}">${row.revision?'#'+row.revision+' · '+row.created+' UTC':'Bản gốc trong kho mã'}</button>`).join('')
      $('#versions').scrollIntoView()
    }catch(e){status.textContent=e.message}
  }
  $('#versions').onclick=async e=>{
    if(!e.target.matches('[data-rev]')||!canLeave())return
    try{
      const res=await api('history',{id,revision:Number(e.target.dataset.rev)})
      if(res.source){input.value=res.source;preview(false);input.focus()}
    }catch(e){status.textContent=e.message}
  }
}
function saved(){
  dialog('Chương đã lưu',contents(state.books.filter(b=>state.marks.includes(b.id)))||'<p>Nhấn biểu tượng đánh dấu trên chương để lưu trên thiết bị này.</p>')
}
function toggleMark(el,id){
  const on=!state.marks.includes(id)
  state.marks=on?[...state.marks,id]:state.marks.filter(n=>n!==id)
  save('marks',state.marks)
  document.querySelectorAll('[data-action="mark"][data-id="'+id+'"]').forEach(node=>node.outerHTML=mark(id))
  nav()
  if($('#dialogTitle')?.textContent==='Chương đã lưu'&&modal.open)saved()
  if(!modal.open)notify(on?'Đã lưu '+label(id):'Đã bỏ lưu '+label(id))
}
function index(){
  const b=state.current
  dialog('Mục lục',contents(state.books)+'<h3>Trong '+label(b.id)+'</h3>'+b.blocks.map((p,i)=>p.type==='h2'?`<a class="section-link" href="${href(b.id)}-p${i}">${esc(p.text)}</a>`:'').join(''))
}
function layout(list){
  state.list=list
  save('list',list)
  $('.cards').classList.toggle('rows',list)
  for(const name of ['list','grid']) $('.views [data-action="'+name+'"]').setAttribute('aria-pressed',String(list===(name==='list')))
}
function changeSize(amount){
  state.size=Math.max(16,Math.min(30,state.size+amount))
  save('size',state.size)
  settings()
  $('#size').textContent=state.size+' px'
}
function moveArt(delta){art((Number(modal.dataset.index)+delta+state.gallery.length)%state.gallery.length)}
const actions={
  admin,search,index,saved,close:()=>{if(canLeave())modal.close()},
  menu:()=>dialog('Điều hướng',links.map(([id,t])=>`<a class="section-link" href="#${id}">${t}</a>`).join('')+'<button class="section-link" data-action="saved">Đã lưu</button>'),
  theme:()=>{state.light=!state.light;save('light',state.light);settings();nav();updateReading()},
  grid:()=>layout(false),list:()=>layout(true),mark:toggleMark,
  type:()=>dialog('Cỡ chữ','<div class="art-nav"><button data-action="smaller" aria-label="Giảm cỡ chữ">A−</button><span id="size">'+state.size+' px</span><button data-action="larger" aria-label="Tăng cỡ chữ">A+</button></div>'),
  smaller:()=>changeSize(-1),larger:()=>changeSize(1),
  note:(_,id)=>dialog('Chú thích '+id,'<p>'+inline(state.current.notes[id])+'</p>'),
  art:(_,id)=>art(id),previous:()=>moveArt(-1),next:()=>moveArt(1),top:()=>window.scrollTo(0,0)
}
document.addEventListener('click',async e=>{
  const el=e.target.closest('[data-action]')
  if(el&&!el.disabled){
    try{await actions[el.dataset.action]?.(el,Number(el.dataset.id))}catch(error){notify(error.message)}
  }
  const link=e.target.closest('a[href^="#"]')
  if(link){
    modal.close()
    if(link.hash===location.hash){e.preventDefault();render()}
  }
  if(e.target===modal){
    const box=modal.getBoundingClientRect()
    if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)actions.close()
  }
})
modal.addEventListener('cancel',e=>{if(!canLeave())e.preventDefault()})
window.addEventListener('beforeunload',e=>{if(dirty()){e.preventDefault();e.returnValue=true}})
window.addEventListener('keydown',e=>{
  if(modal.open&&modal.className==='art'){
    if(e.key==='ArrowLeft')moveArt(-1)
    if(e.key==='ArrowRight')moveArt(1)
  }
})
settings()
async function init(){
  try{
    const info=offline||await (pages?pagesBook():api('book'))
    if(offline)$('#admin').remove()
    load(info.book)
    history.scrollRestoration='manual'
    window.addEventListener('hashchange',render)
    window.addEventListener('scroll',updateReading,{passive:true})
    render()
    if(!offline&&route()==='bien-tap')await admin()
  }catch(e){main.innerHTML='<p class="wrap loading">Không mở được sách. Vui lòng tải lại trang.</p>';console.error(e)}
}
init()
