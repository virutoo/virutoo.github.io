import {readFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
const home=readFileSync('dist/index.html','utf8')
assert.equal(home.match(/github.com\/virutoo\//g)?.length,3)
const posts=[...home.matchAll(/href="(\/posts\/[^"]+)"/g)]
assert(posts.length>=2)
for(const [,url] of posts)assert(existsSync('dist'+url.replace(/\/$/,'')+'/index.html'))
for(const id of ['projects','blog','about'])assert(home.includes('id="'+id+'"'))
for(const path of ['/',...posts.map(([,url])=>url)]){
  const html=readFileSync('dist'+path.replace(/\/$/,'')+'/index.html','utf8')
  assert.equal(html.match(/<h1\b/g)?.length,1,path)
  assert(html.includes('href="#main"') && html.includes('id="main"'),path)
  for(const id of ['projects','blog','about'])assert(html.includes('href="/#'+id+'"'),path)
  for(const [,href] of html.matchAll(/<a\b[^>]* href="([^"]+)"/g)){
    const url=new URL(href,'https://virutoo.github.io'+path)
    if(url.origin!=='https://virutoo.github.io')continue
    const target=readFileSync('dist'+url.pathname.replace(/\/$/,'')+'/index.html','utf8')
    if(url.hash)assert(target.includes('id="'+url.hash.slice(1)+'"'),href)
  }
}
