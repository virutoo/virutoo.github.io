import {posts,site,xml} from '../notes.js'
export function GET(){
 const items=posts.map(({frontmatter:p,url})=>{
   const link=site+url.replace(/\/?$/,'/')
   return '<item><title>'+xml(p.title)+'</title><link>'+link+'</link><guid>'+link+'</guid><description>'+xml(p.description)+'</description><pubDate>'+new Date(p.date).toUTCString()+'</pubDate></item>'
 })
 return new Response('<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Rama Krishnan | Engineering notes</title><link>'+site+'/</link><description>Cybersecurity and software projects</description>'+items.join('')+'</channel></rss>',{headers:{'Content-Type':'application/rss+xml'}})
}
