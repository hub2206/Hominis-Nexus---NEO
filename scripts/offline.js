// A single self-contained reader. Never bundle server environment or change history.
import {readFileSync,writeFileSync,readdirSync,mkdirSync} from 'node:fs'
import {parseChapter} from '../public/book.js'
const text=path=>readFileSync(path,'utf8')
function uri(path,type){
  return 'data:'+type+';base64,'+readFileSync('public/'+path).toString('base64')
}
const book=readdirSync('chapters').filter(name=>/^\d+\.md$/.test(name))
  .map(name=>({source:text('chapters/'+name).trim(),id:parseInt(name)})).sort((a,b)=>a.id-b.id)
const assets={'mark.svg':uri('mark.svg','image/svg+xml')}
for(const b of book)for(const p of parseChapter(b.source).pics){
  const path='art/'+p.name+'.webp'
  assets[path]=uri(path,'image/webp')
}
const style=text('public/style.css').replace(/url\(([^)]+)\)/g,(_,p)=>'url('+uri(p,p.startsWith('fonts/')?'font/woff2':'image/webp')+')')
const fonts=readdirSync('public/fonts').filter(n=>n.endsWith('.txt')).map(n=>text('public/fonts/'+n)).join('\n')
const js='const esc=(s)=>escapeHTML(s);\n'+['book','icons','app'].map(n=>text('public/'+n+'.js').replace(/^import .*$/gm,'').replace(/^export /gm,'')).join('\n')
const data=JSON.stringify({book,assets}).replaceAll('<','\\u003c')
const html=text('public/index.html')
  .replaceAll('src="mark.svg"','src="'+assets['mark.svg']+'"')
  .replace('href="mark.svg"','href="'+assets['mark.svg']+'"')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+style+'</style>')
  .replace('<script type="module" src="app.js"></script>','')
  .replace('</body>',()=>'<script>window.HN_OFFLINE='+data+';\n'+js+'</script>\n<!--'+fonts.replaceAll('--','—')+'-->\n</body>')
mkdirSync('dist',{recursive:true})
writeFileSync('dist/Hominis-Nexus.html',html)
