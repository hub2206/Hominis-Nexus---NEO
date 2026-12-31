export const escapeHTML = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")

export function roman(n){
  let label=''
  for(const [v,s] of [[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']]){
    while(n>=v){label+=s;n-=v}
  }
  return label
}

export function parseChapter(source) {
  const [heading,...lines]=source.trim().split(/\r?\n/).map(x=>x.trim()).filter(Boolean)
  if(!heading?.startsWith('# ')||heading.length>152) throw Error('Dòng đầu cần có dạng “# Tên chương” (tối đa 150 ký tự).')
  const blocks=[],notes={},pics=[]
  for(const line of lines){
    const note=line.match(/^\[\^(\d+)\]: (.+)$/)
    if(note){ notes[note[1]]=note[2]; continue }
    const pic=line.match(/^!\[(.+)\]\(art\/([\w-]+)\.webp\)$/)
    let type='p',text=line
    if(pic){
      const image={type:'figure',text:pic[1],name:pic[2],index:blocks.length}
      pics.push(image)
      blocks.push(image)
      continue
    }
    if(line.startsWith('![')) throw Error('Tranh cần có dạng ![Chú thích](art/eye.webp).')
    for(const [prefix,tag] of [['## ','h2'],['### ','h3'],['> ','blockquote']]){
      if(line.startsWith(prefix)){ type=tag; text=line.slice(prefix.length);break }
    }
    blocks.push({type,text})
  }
  if(!blocks.some(b=>b.type==='p' && b.text)) throw Error('Hãy viết nội dung chương.')
  for(const block of blocks) for(const [,num] of block.text.matchAll(/\[\^(\d+)\]/g)){
    if(!notes[num]) throw Error('Thiếu chú thích [^'+num+'].')
  }
  return {title:heading.slice(2),blocks,notes,pics}
}
