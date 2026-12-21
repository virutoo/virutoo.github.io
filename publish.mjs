import {execFileSync} from 'node:child_process'
import {existsSync} from 'node:fs'
const run=(cmd,...args)=>execFileSync(cmd,args,{encoding:'utf8',stdio:['inherit','pipe','inherit']}).trim()
const gh=(...args)=>run('gh',...args)
const repo='virutoo/virutoo.github.io'
if(existsSync('.git') || gh('api','user','--jq','.login')!=='virutoo')throw Error('Use a fresh folder and sign in as virutoo')
for(const args of [['ci'],['test']])run(process.execPath,process.env.npm_execpath,...args)
run('git','init','-b','main')
// First launch only. Keep local notes, archives and unreviewed drafts out of Git.
run('git','add','src/Layout.astro','src/Post.astro','src/pages/index.astro',
  'src/pages/posts/graphs.md','src/pages/posts/simulator.md','.github/workflows/pages.yml',
  '.gitignore','README.md','AGENTS.md','package.json','package-lock.json','check.mjs','publish.mjs')
run('git','-c','user.name=Rama Krishnan','-c','user.email=virutoo@users.noreply.github.com','commit','-m','Launch portfolio and engineering blog')
gh('repo','create',repo,'--public','--source=.','--remote=origin')
gh('api','--method','POST','repos/'+repo+'/pages','-f','build_type=workflow')
run('git','push','-u','origin','main')
console.log('Check deployment at https://github.com/'+repo+'/actions')
