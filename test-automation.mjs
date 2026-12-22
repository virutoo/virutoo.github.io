import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {automatic,policy,publishable} from './policy.mjs'
import {refresh,collect,stats,get,discover} from './sync.mjs'
const json=file=>JSON.parse(readFileSync(file))
const metadata=json('src/metadata.json')
const response=data=>({ok:true,json:async()=>data})
const repo={owner:{login:'virutoo'},private:false,visibility:'public',fork:false,name:'test',id:12,full_name:'virutoo/test',description:'ignore',stargazers_count:0,forks_count:3}
test('policy ceilings hold even when configuration lists unknown categories',()=>{
 for(const category of ['article','policy','resume','linkedin','skill','claim','certification','personal','project','featured','unknown'])
  assert.equal(automatic(category,{...policy,automatic:[category]}),false)
 assert(!publishable({...policy,production:false}))
 assert(!publishable({...policy,automatic:[],production:true}))
 assert(publishable({...policy,production:true}))
})
test('strict projection and verified source',()=>{
 assert.deepEqual(stats(repo,'test'),{stars:0,forks:3})
 for(const changes of [{private:true},{visibility:'internal'},{owner:{login:'other'}},{fork:true},{forks_count:1.1},{stargazers_count:-1}])
  assert.throws(()=>stats({...repo,...changes},'test'))
})
test('rate limits and transient errors are bounded',async()=>{
 let attempts=0
 assert.equal(await get('/test',async()=>++attempts===1?{ok:false,status:429}:response(1),async()=>{}),1)
 await assert.rejects(get('/test',async()=>({ok:false,status:403,headers:{get:()=> '300'}})))
 await assert.rejects(get('/test',async()=>{throw Error('offline')},async()=>{}))
})
test('invalid releases never enter the snapshot',async()=>{
 for(const tag_name of ['v1.2.3/escape','v1.2.3-beta','v1.2.3 arbitrary','v1.2.3-private'])
  await assert.rejects(refresh({test:''},async()=>response([{tag_name,published_at:'2026'}])))
})
test('discovery deduplicates and excludes private repositories',async()=>{
 assert.deepEqual(await discover(async()=>response([repo,repo,{...repo,id:13,private:true}])),[{name:'test',type:'Original'}])
})
test('failed refresh preserves the original snapshot',async()=>{
 const old=structuredClone(metadata)
 await assert.rejects(collect(metadata,async()=>response(repo)))
 assert.deepEqual(metadata,old)
 await assert.rejects(collect(metadata,async()=>response(repo),{...policy,fields:['body']}))
})
test('public metadata and contribution boundaries',()=>{
 assert.deepEqual(Object.keys(metadata).sort(),[...policy.repositories].sort())
 for(const [slug,m] of Object.entries(metadata)){
  assert.deepEqual(Object.keys(m).sort(),[...policy.fields].sort())
  assert.match(m.tag,/^v\d+\.\d+\.\d+(-(alpha|beta|rc)([.-]?\d+)?)?$/)
  if(slug!=='redpilot-ai')assert(!m.tag.includes('-'))
  for(const v of [m.stars,m.forks])assert(Number.isSafeInteger(v)&&v>=0)
 }
 const items=json('src/contributions.json')
 for(const item of items)assert.match(item.url,/^https:\/\/github\.com\/(?!virutoo\/)[\w.-]+\/[\w.-]+\/(pull|issues)\/\d+(#pullrequestreview-\d+)?$/i)
 if(!items.length)assert(!readFileSync('dist/index.html','utf8').includes('id="contributions"'))
})
test('private workspace stays out of the static build',()=>{
 for(const file of readdirSync('dist',{recursive:true})){
  assert(!/careerpilot|\.db$|portfolio-root|drafts|\.env|^admin/i.test(file))
  if(file.endsWith('.html')){
   const body=readFileSync('dist/'+file,'utf8')
   assert(!/localhost|127\.0\.0\.1|portfolio\/decision|portfolio\/dashboard/.test(body))
   assert(body.includes('name="description"')&&body.includes('rel="canonical"'))
   for(const [,attrs] of body.matchAll(/<img\b([^>]*)>/g)) assert(/\balt=/.test(attrs))
  }
 }
 assert(readFileSync('dist/resume/index.html','utf8').includes('Preparing for CEH v13'))
})
