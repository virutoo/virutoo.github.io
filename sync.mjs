import {readFileSync, writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
export async function refresh(current, request=fetch){
  const result={}
  for(const slug of Object.keys(current)){
    const response=await request('https://api.github.com/repos/virutoo/'+slug+'/releases?per_page=100',{
      headers:{Accept:'application/vnd.github+json'},redirect:'error',signal:AbortSignal.timeout(15000)
    })
    if(!response.ok)throw Error(slug+' HTTP '+response.status)
    const release=(await response.json()).filter(r=>!r.draft && r.published_at &&
      (!r.prerelease || slug==='redpilot-ai') && /^v\d+\.\d+\.\d+(-[a-z0-9.-]+)?$/i.test(r.tag_name))
      .sort((a,b)=>b.published_at.localeCompare(a.published_at))[0]
    if(!release)throw Error('No compatible release for '+slug)
    result[slug]=release.tag_name
  }
  return result
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
  const file='src/releases.json'
  const current=JSON.parse(readFileSync(file))
  const next=await refresh(current)
  for(const key in next)console.log(key,current[key],'→',next[key])
  writeFileSync(file,JSON.stringify(next,null,2)+'\n')
}
