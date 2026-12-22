import {readFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
const home=readFileSync('dist/index.html','utf8')
const cases=[...home.matchAll(/href="(\/projects\/[^"]+)"/g)].map(m=>m[1])
assert.equal(new Set(cases).size,3)
const posts=[...home.matchAll(/href="(\/posts\/[^"]+)"/g)]
assert(posts.length>=2)
for(const [,url] of posts)assert(existsSync('dist'+url.replace(/\/$/,'')+'/index.html'))
for(const id of ['projects','blog','about'])assert(home.includes('id="'+id+'"'))
const paths=['/','/resume/','/about/','/writing/','/recruiters/',...cases,...posts.map(([,url])=>url)]
const site='https://virutoo.github.io'
const sitemap=readFileSync('dist/sitemap.xml','utf8')
const rss=readFileSync('dist/rss.xml','utf8')
assert(readFileSync('dist/robots.txt','utf8').includes(site+'/sitemap.xml'))
for(const [,url] of posts) assert(rss.includes('<guid>'+site+url+'</guid>'),url)
for(const path of paths){
  assert(sitemap.includes('<loc>'+site+path+'</loc>'),path)
  const html=readFileSync('dist'+path.replace(/\/$/,'')+'/index.html','utf8')
  assert.equal(html.match(/<h1\b/g)?.length,1,path)
  assert(html.includes('href="#main"') && html.includes('id="main"'),path)
  for(const id of ['projects','blog','about'])assert(html.includes('href="/#'+id+'"'),path)
  for(const [,href] of html.matchAll(/<a\b[^>]* href="([^"]+)"/g)){
    const url=new URL(href,'https://virutoo.github.io'+path)
    if(url.origin!=='https://virutoo.github.io')continue
    if(url.pathname==='/rss.xml'){assert(existsSync('dist/rss.xml'));continue}
    if(url.pathname.endsWith('.webp')){assert(existsSync('dist'+url.pathname)); continue}
    if(url.pathname.endsWith('.pdf')){
      assert.equal(readFileSync('dist'+url.pathname).subarray(0,5).toString(),'%PDF-')
      continue
    }
    const target=readFileSync('dist'+url.pathname.replace(/\/$/,'')+'/index.html','utf8')
    if(url.hash)assert(target.includes('id="'+url.hash.slice(1)+'"'),href)
  }
}

import {refresh} from './sync.mjs'
const mock=async url=>{
 const repo=url.split('/releases?')[0]
 const rows=[['v2.0.0-alpha',true,false],['v1.0.0',false,false],['v3.0.0',false,true]]
 return {ok:true,json:async()=>rows.map(([tag_name,prerelease,draft],i)=>({tag_name,prerelease,draft,id:i+1,published_at:i===1?'2026-01-01T00:00:00Z':'2026-02-01T00:00:00Z',url:repo+'/releases/'+(i+1),html_url:repo.replace('api.github.com/repos','github.com')+'/releases/tag/'+tag_name}))}
}
assert.deepEqual(await refresh({sample:'','redpilot-ai':''},mock),{sample:'v1.0.0','redpilot-ai':'v2.0.0-alpha'})
await assert.rejects(refresh({sample:''},async()=>({ok:false,status:404})))
