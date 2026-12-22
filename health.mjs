import assert from 'node:assert/strict'
const origin='https://virutoo.github.io'
const checked=new Set()
// These two public profiles may present sign-in walls. Verify their exact
// destinations locally and keep the fetch allowlist unchanged.
const profiles=new Set(["https://www.linkedin.com/in/rama-krishnan-189231241/","https://profile.hackthebox.com/profile/019ed518-2443-7197-ba47-7650a2488486"])
const profileLinks=new Set()
async function get(url){
 if(![origin,'https://github.com'].includes(url.origin))throw Error('Unexpected destination')
 const r=await fetch(url,{signal:AbortSignal.timeout(20000),redirect:'error'})
 assert(r.ok,url.href+' '+r.status)
 return r
}
const xml=await (await get(new URL('/sitemap.xml',origin))).text()
const urls=[...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1])
assert(urls.length>=7)
for(const href of urls){
 const url=new URL(href)
 assert.equal(url.origin,origin)
 const page=await (await get(url)).text()
 for(const part of ['<title>','rel="canonical"','name="description"','href="#main"','<h1','<main'])assert(page.includes(part),href+' '+part)
 for(const [,kind,path] of page.matchAll(/<(a|img)\b[^>]*? (?:href|src)="([^"]+)"/g)){
  if(kind==='a' && profiles.has(path)){
   profileLinks.add(path)
   continue
  }
  const link=new URL(path,url)
  if(link.hash&&link.origin===origin){
   const target=link.pathname===url.pathname?page:await (await get(link)).text()
   assert(target.includes('id="'+link.hash.slice(1)+'"'),link.href)
  }
  link.hash=''
  if(checked.has(link.href))continue
  const r=await get(link)
  if(kind==='img')assert(r.headers.get('content-type')?.startsWith('image/'))
  if(link.pathname.endsWith('.pdf'))assert(Buffer.from(await r.arrayBuffer()).subarray(0,5).equals(Buffer.from('%PDF-')))
  else if(link.pathname==='/rss.xml')assert((await r.text()).includes('<item>'))
  else await r.body?.cancel()
  checked.add(link.href)
 }
}
assert.equal(profileLinks.size,profiles.size,'Expected both portfolio profiles')
console.log('Two profile URLs matched locally. Check reachability manually.')
console.log(urls.length+' pages and '+checked.size+' link targets passed')
