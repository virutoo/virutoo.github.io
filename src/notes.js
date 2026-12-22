export const posts=Object.values(import.meta.glob('./pages/posts/*.md',{eager:true}))
  .sort((a,b)=>b.frontmatter.date.localeCompare(a.frontmatter.date))
export const minutes=text=>Math.max(1,Math.ceil(text.trim().split(/\s+/).length/200))
export const site='https://virutoo.github.io'
export const xml=text=>text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
