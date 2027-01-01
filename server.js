import { createServer } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join, extname } from 'node:path'
import { randomBytes, timingSafeEqual, createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { parseChapter } from './public/book.js'

const root = fileURLToPath(new URL('.', import.meta.url))
const dir = process.env.DATA_DIR || join(root, 'data')
mkdirSync(dir, {recursive:true, mode:0o700})
const db = new DatabaseSync(join(dir, 'book.sqlite'))
db.exec(`CREATE TABLE IF NOT EXISTS versions (
  revision INTEGER PRIMARY KEY, id INTEGER NOT NULL, source TEXT NOT NULL,
  created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
  CREATE INDEX IF NOT EXISTS by_chapter ON versions(id,revision);`)

const chapters = new Map()
for (const name of readdirSync(join(root, 'chapters')).sort()) {
  if (!/^\d+\.md$/.test(name)) continue
  const id = parseInt(name)
  const source = readFileSync(join(root, 'chapters', name),'utf8').trim()
  parseChapter(source)
  chapters.set(id,{id,source,revision:0})
}
for (const row of db.prepare('SELECT id,source,revision FROM versions WHERE revision IN (SELECT max(revision) FROM versions GROUP BY id)').all()) {
  chapters.set(row.id,row)
}
const book = () => [...chapters.values()].sort((a,b)=>a.id-b.id)
const code = process.env.EDITOR_CODE
const production = process.env.NODE_ENV === 'production'
const privateEditor = process.env.CODESPACES === 'true' && process.env.HN_SPLIT === '1'
const port = Number(process.env.PORT || 3000)
const ownerURL = privateEditor ? `https://${process.env.CODESPACE_NAME}-3001.${process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN || 'app.github.dev'}/#bien-tap` : undefined
const key = process.env.OWNER_KEY
const enabled = !!code && (privateEditor || (!production && !process.env.CODESPACES) || (key?.length ?? 0) >= 32)
if (!enabled) console.warn('Read-only mode: configure EDITOR_CODE and, in production, OWNER_KEY (32+ characters).')

const sessions = new Map()
const failures = new Map()
const token = () => randomBytes(32).toString('hex')
const digest = value => createHash('sha256').update(String(value)).digest()
const same = (a,b) => !!b && typeof a === 'string' && timingSafeEqual(digest(a),digest(b))
const cookie = (name,value,age) => name+'='+value+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+age+((production||privateEditor)?'; Secure':'')
const getCookie = (req,name) => req.headers.cookie?.split(/; */).find(s=>s.startsWith(name+'='))?.slice(name.length+1)
const deviceId = key && digest('paired:'+key).toString('hex')
setInterval(()=>{
  for (const table of [sessions,failures]) for(const [k,v] of table) if(v.until<=Date.now()) table.delete(k)
},60000).unref()

function fail(status,message) {
  throw Object.assign(new Error(message),{status})
}
async function body(req) {
  if(req.headers['content-type']!=='application/json' || req.headers['x-hn']!=='1' ||
    (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site']!=='same-origin')) fail(403,'Yêu cầu bị từ chối.')
  let size=0
  const chunks=[]
  for await(const chunk of req) {
    if((size+=chunk.length)>512000) fail(413,'Chương quá dài (tối đa 500 KB).')
    chunks.push(chunk)
  }
  try {
    const data=JSON.parse(Buffer.concat(chunks))
    if(data && typeof data==='object') return data
  } catch {}
  fail(400,'Dữ liệu không hợp lệ.')
}
async function api(req,res,path,readOnly) {
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Type','application/json; charset=utf-8')
  const send = obj => res.end(JSON.stringify(obj))
  if(readOnly) {
    if(req.method==='GET' && path==='/api/book') return send({book:book(),ownerURL})
    fail(403,'Cổng chỉ đọc.')
  }
  const sid=getCookie(req,'hn_session')
  const editor=!!enabled && sessions.get(sid)?.until>Date.now()
  const paired=same(getCookie(req,'hn_device'),deviceId)
  if(req.method==='GET' && path==='/api/book') return send({book:book(),editor,enabled,needsKey:!!key&&!paired})
  if(req.method!=='POST') fail(405,'Sai phương thức.')
  const data=await body(req)
  if(path==='/api/login' && enabled) {
    // Only trust a client IP header when the host explicitly sets it at the edge.
    const ip=(process.env.CLIENT_IP_HEADER && req.headers[process.env.CLIENT_IP_HEADER])||req.socket.remoteAddress
    let attempts=failures.get(ip)
    if(!attempts || attempts.until<=Date.now()) attempts={count:0,until:Date.now()+600000}
    if(attempts.count>=6) fail(429,'Thử quá nhiều lần. Vui lòng đợi 10 phút.')
    if(!same(data.code,code) || (key&&!paired&&!same(data.key,key))) {
      attempts.count++
      failures.set(ip,attempts)
      fail(401,'Thông tin đăng nhập chưa đúng.')
    }
    failures.delete(ip)
    sessions.delete(sid)
    const next=token()
    sessions.set(next,{until:Date.now()+3600000})
    const cookies=[cookie('hn_session',next,3600)]
    if(key&&!paired) cookies.push(cookie('hn_device',deviceId,7776000))
    res.setHeader('Set-Cookie',cookies)
    return send({ok:true})
  }
  if(path==='/api/logout') {
    sessions.delete(sid)
    res.setHeader('Set-Cookie',[cookie('hn_session','',0),...(data.forget?[cookie('hn_device','',0)]:[])])
    return send({ok:true})
  }
  if(!editor) fail(401,'Hãy đăng nhập lại để sửa sách.')
  const current=chapters.get(data.id)
  if(path==='/api/history' && current) {
    const rows=db.prepare('SELECT revision,created FROM versions WHERE id=? ORDER BY revision DESC LIMIT 100').all(data.id)
    const file=join(root,'chapters',String(data.id).padStart(2,'0')+'.md')
    if(data.revision===0) return send({source:readFileSync(file,'utf8').trim()})
    if(data.revision) return send(db.prepare('SELECT source FROM versions WHERE id=? AND revision=?').get(data.id,data.revision)||{})
    if(readdirSync(join(root,'chapters')).includes(file.split('/').pop())) rows.push({revision:0})
    return send(rows)
  }
  if(path==='/api/publish') {
    if(!current && (!Number.isSafeInteger(data.id)||data.id<1||data.id>book().at(-1).id+1)) fail(400,'Số chương không hợp lệ.')
    if(data.revision!==(current?.revision??-1)) fail(409,'Chương đã thay đổi. Hãy sao chép bản sửa và tải lại trang.')
    if(typeof data.source!=='string') fail(400,'Thiếu nội dung.')
    const source=data.source.trim()
    try {
      for(const pic of parseChapter(source).pics) {
        if(!existsSync(join(root, "public", "art", pic.name+".webp"))) fail(400,"Không tìm thấy tranh "+pic.name+".")
      }
    } catch(e) { fail(400,e.message) }
    const revision=db.prepare('INSERT INTO versions(id,source) VALUES(?,?)').run(data.id,source).lastInsertRowid
    chapters.set(data.id,{id:data.id,source,revision})
    return send({book:book()})
  }
  fail(404,'Không tìm thấy.')
}

const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.woff2':'font/woff2','.webp':'image/webp','.txt':'text/plain'}
function serve(port,readOnly) {
  const server=createServer(async (req,res)=>{
    res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'")
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Referrer-Policy','no-referrer')
    try {
      const path = new URL(req.url,'http://localhost').pathname
      if(path.startsWith('/api/')) return await api(req,res,path,readOnly)
      const file = path==='/' ? '/index.html' : path
      if(!/^\/(?:art\/|fonts\/)?[\w-]+\.[a-z0-9]+$/.test(file)||!mime[extname(file)]) fail(404,'Không tìm thấy.')
      const bytes=await readFile(join(root,'public',file))
      res.setHeader('Content-Type',mime[extname(file)])
      res.setHeader('Cache-Control',/^\/(art|fonts)\//.test(file)?'public,max-age=86400':'no-cache')
      res.end(bytes)
    } catch(e) {
      const status=e.status || (e.code==='ENOENT'?404:500)
      if(status===500) console.error(e.message)
      res.writeHead(status,{'Content-Type':'application/json'})
      res.end(JSON.stringify({error:e.status?e.message:'Không thể thực hiện yêu cầu.'}))
    }
  })
  server.listen(port,process.env.HOST||'0.0.0.0',()=>console.log('Hominis Nexus listening on '+server.address().port))
}
serve(port,privateEditor)
if(privateEditor)serve(3001,false)
