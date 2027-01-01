import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {parseChapter} from '../public/book.js'
import {randomUUID} from 'node:crypto'

const code = randomUUID()
const headers = {'Content-Type':'application/json','X-HN':'1'}
function data(t){
  const dir=mkdtempSync(join(tmpdir(),'hominis-test-'))
  const stops=[]
  t.after(async()=>{
    // Windows keeps the SQLite file locked until the server exits.
    for (const stop of stops) await stop()
    rmSync(dir,{recursive:true,force:true,maxRetries:3})
  })
  return {dir,stops}
}
async function open(t,{dir,stops},extra={}){
  const server=spawn(process.execPath,['server.js'],{
    env:{HOST:'127.0.0.1',PORT:'0',EDITOR_CODE:code,DATA_DIR:dir,...extra},
    stdio:['ignore','pipe','inherit']
  })
  const stop=async()=>{if(!server.killed){server.kill();await once(server,'exit')}}
  stops.push(stop)
  const [log]=await once(server.stdout,'data')
  const url='http://127.0.0.1:'+log.toString().trim().split(' ').at(-1)
  const post=(path,body={},cookie='')=>fetch(url+'/api/'+path,{method:'POST',headers:{...headers,cookie},body:JSON.stringify(body)})
  const read=()=>fetch(url+'/api/book').then(r=>r.json())
  return {url,post,read,stop}
}
test('serves only released chapters with their illustrations and references',async t=>{
  const {url,read}=await open(t,data(t))
  const {book}=await read()
  const pages=readFileSync('index.html','utf8').match(/data-pages="([^"]+)"/)[1].split(/\s+/).map(Number)
  assert.deepEqual(book.map(b=>b.id),pages)
  const third=parseChapter(book.find(b=>b.id===3).source)
  assert.equal(third.title,'MERS-CoV – Tái khởi động')
  assert.deepEqual(third.pics.map(p=>p.name),['gia-he','loi-don'])
  assert.ok(third.blocks.some(p=>p.text==='Con người thật sự quá tuyệt vời trong kế hoạch của tôi.'))
  const fourth=parseChapter(book.find(b=>b.id===4).source)
  assert.equal(fourth.title,'Sàng lọc')
  assert.equal(fourth.blocks.at(-1).text,'Trong những tháng nóng nhất của năm 2027.')
  const fifth=parseChapter(book.find(b=>b.id===5).source)
  assert.equal(fifth.blocks[1].text,'Từ 300 đến 600 lít nước.')
  assert.equal(fifth.blocks.at(-1).text,'Đủ khỏe để sống sót qua chính cái giai đoạn mà những người đã chết chẳng bao giờ có dịp hoàn thành.')
  const sixth=parseChapter(book.find(b=>b.id===6).source)
  assert.equal(sixth.title,'Kết thúc hay khởi đầu')
  assert.ok(sixth.blocks.some(p=>p.text==='Giống loài ấy còn giữ lại bao nhiêu phần của con người?'))
  assert.equal(sixth.blocks.at(-1).text,'Bộ não.')
  assert.equal(JSON.stringify(book).includes(code),false)
  let images=0
  for(const b of book){
    const chapter=parseChapter(b.source)
    assert.ok(chapter.blocks.length>40)
    for(const pic of chapter.pics){
      const response=await fetch(url+'/art/'+pic.name+'.webp')
      assert.equal(response.headers.get('content-type'),'image/webp')
      images++
    }
  }
  assert.ok(images>=8)
  for(const path of ['/.env','/data/book.sqlite','/server.js','/chapters/01.md'])assert.equal((await fetch(url+path)).status,404)
  assert.throws(()=>parseChapter('# Test\nBad[^5]'))
})
test('enforces login and validates writes, versions, restart and logout',async t=>{
  const dir=data(t)
  const {url,post,read,stop}=await open(t,dir)
  const update={id:1,source:'# Sửa\n\nBản mới',revision:0}
  assert.equal((await post('publish',update)).status,401)
  assert.equal((await post('history',{id:1})).status,401)
  assert.equal((await post('login',{code:'wrong'})).status,401)
  const cookie=(await post('login',{code})).headers.get('set-cookie').split(';')[0]
  assert.equal((await fetch(url+'/api/publish',{method:'POST',headers:{cookie},body:JSON.stringify(update)})).status,403)
  assert.equal((await post('publish',{...update,source:''},cookie)).status,400)
  assert.equal((await post('publish',update,cookie)).status,200)
  assert.equal((await post('publish',update,cookie)).status,409)
  assert.equal((await read()).book[0].source,update.source)
  const history=await (await post('history',{id:1},cookie)).json()
  assert.equal(history.at(-1).revision,0)
  const original=await (await post('history',{id:1,revision:0},cookie)).json()
  assert.match(original.source,/Tôi không phải bạn/)
  const originalIds=(await read()).book.map(b=>b.id)
  const available=originalIds.findIndex((id,i)=>id!==i+1)
  const newId=available<0?originalIds.length+1:available+1
  for(const id of [0,1.5,'3',originalIds.at(-1)+2]){
    assert.equal((await post('publish',{...update,id,revision:-1},cookie)).status,400)
  }
  assert.equal((await post('publish',{...update,id:newId,revision:-1},cookie)).status,200)
  assert.equal((await post('logout',{},cookie)).status,200)
  assert.equal((await post('publish',update,cookie)).status,401)
  await stop()
  const again=await open(t,dir)
  const restored=(await again.read()).book
  assert.deepEqual(restored.map(b=>b.id),[...originalIds,newId].sort((a,b)=>a-b))
  assert.equal(restored[0].source,update.source)
})
test('production requires owner key and limits login attempts',async t=>{
  const key=randomUUID()
  const {post}=await open(t,data(t),{NODE_ENV:'production',OWNER_KEY:key})
  assert.equal((await post('login',{code})).status,401)
  const login=await post('login',{code,key})
  assert.equal(login.status,200)
  const cookies=login.headers.getSetCookie()
  assert.equal(cookies.length,2)
  assert.ok(cookies.every(c=>c.includes('Secure')&&c.includes('HttpOnly')))
  assert.equal((await post('login',{code},cookies[1].split(';')[0])).status,200)
  for(let i=0;i<6;i++)assert.equal((await post('login',{})).status,401)
  assert.equal((await post('login',{})).status,429)
})
test('Codespaces reader port rejects every write, including a valid code',async t=>{
  const {read,post}=await open(t,data(t),{CODESPACES:'true',CODESPACE_NAME:'sample',HN_SPLIT:'1'})
  assert.equal((await read()).ownerURL,'https://sample-3001.app.github.dev/#bien-tap')
  assert.equal((await post('login',{code})).status,403)
  assert.equal((await post('publish')).status,403)
  const editor=await fetch('http://127.0.0.1:3001/api/login',{method:'POST',headers,body:JSON.stringify({code})})
  assert.equal(editor.status,200)
})
