// Windows helper. Opening it only serves a loopback page. Authentication and
// publication are separate explicit actions on that page.
import { createServer } from 'node:http'
import { createHash, randomBytes } from 'node:crypto'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { readFileSync, existsSync, readdirSync, mkdirSync, writeFileSync, renameSync } from 'node:fs'
import { homedir } from 'node:os'
import { resolve, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { stripVTControlCharacters } from 'node:util'
import { setTimeout as sleep } from 'node:timers/promises'

const here=dirname(fileURLToPath(import.meta.url))
const root=resolve(here,'..')
const assets=join(root,'dist-online')
const script=join(here,'node_modules','wrangler','bin','wrangler.js')
const data=join(process.env.LOCALAPPDATA||join(homedir(),'AppData','Local'),'Study Together')
const fileName='room-setup.json'
const hex=n=>randomBytes(n).toString('hex')
const newRoom=account=>({name:'study-together-'+hex(6),key:randomBytes(32).toString('base64url'),account})
const accountId=id=>typeof id==='string'&&/^[0-9a-f]{32}$/i.test(id)

function checkFiles(){
  for(const name of [script,join(assets,'index.html'),join(here,'worker.js'),join(root,'engine.js'),join(root,'library.js'),
    ...['delivery.js','together.js','harvest.js','learning.js'].map(file=>join(root,file)),
    ...['setup.js','setup.css','setup.html','setup-cover.jpg'].map(file=>join(here,file))]){
    if(!existsSync(name))throw Error('A setup file is missing. Extract the entire online setup ZIP and try again.')
  }
  for(const item of readdirSync(assets,{recursive:true,withFileTypes:true})){
    const name=join(item.parentPath,item.name).slice(assets.length+1).replaceAll('\\','/')
    const allowed=item.isDirectory()?name==='assets':item.isFile()&&
      /^(index\.html|_headers|study\.ico|paw\.svg|THIRD-PARTY-NOTICES\.txt|assets\/[\w.-]+\.(js|css|woff2))$/.test(name)
    if(!allowed)throw Error('The web build has an unexpected file. Extract a fresh online setup ZIP.')
  }
  const cfg=JSON.parse(readFileSync(join(here,'wrangler.jsonc'),'utf8'))
  if(cfg.assets.directory!=='../dist-online'||cfg.main!=='worker.js')throw Error('Unexpected hosting configuration.')
}
function workerUrl(name,output){
  const matches=output.match(/https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev\b/g)||[]
  return matches.find(url=>url.startsWith('https://'+name+'.'))
}
function readRoom(dir){
  const file=join(dir,fileName)
  if(!existsSync(file))return null
  const r=JSON.parse(readFileSync(file,'utf8'))
  if(!/^study-together-[a-f0-9]{12}$/.test(r.name)||!accountId(r.account)||
    !/^[a-zA-Z0-9_-]{43}$/.test(r.key)||(r.origin&&workerUrl(r.name,r.origin)!==r.origin)){
    throw Error('The saved room settings need recovery. Your existing link has been left unchanged.')
  }
  return r
}
function record(dir,room,first){
  mkdirSync(dir,{recursive:true})
  const file=join(dir,fileName)
  const dest=first?file:file+'.'+hex(5)+'.tmp'
  writeFileSync(dest,JSON.stringify(room),{flag:'wx',mode:0o600})
  if(!first)renameSync(dest,file)
}
const linkOf=room=>room?.origin?room.origin+'/#together='+room.key:''
const deployArgs=room=>['deploy','--config','wrangler.jsonc','--name',room.name,
  '--var','ROOM_DIGEST:'+createHash('sha256').update(room.key).digest('hex')]

function run(args,account){
  return new Promise(resolve=>{
    const env={...process.env,WRANGLER_SEND_METRICS:'false',WRANGLER_HIDE_BANNER:'true',
      WRANGLER_LOAD_DOT_ENV:'false',NO_COLOR:'1',CLOUDFLARE_DISABLE_DEPENDENCY_CHECK:'1'}
    for(const k of ['CLOUDFLARE_API_KEY','CLOUDFLARE_EMAIL','CLOUDFLARE_API_TOKEN','CF_API_TOKEN','CF_ACCOUNT_ID','CLOUDFLARE_ACCOUNT_ID','CLOUDFLARE_API_BASE_URL'])delete env[k]
    if(account)env.CLOUDFLARE_ACCOUNT_ID=account
    const proc=spawn(process.execPath,[script,...args],{cwd:here,env,windowsHide:true,stdio:['ignore','pipe','pipe']})
    let out='',err=''
    proc.stdout.on('data',d=>out=(out+d).slice(-90000))
    proc.stderr.on('data',d=>err=(err+d).slice(-90000))
    proc.once('error',()=>resolve({ok:false,out:'',err:'Cannot start the hosting helper.'}))
    proc.once('close',code=>resolve({ok:code===0,out:stripVTControlCharacters(out),err:stripVTControlCharacters(err)}))
  })
}
async function verify(room){
  for(let n=0;n<8;n++){
    try{
      const r=await fetch(room.origin+'/api/entry',{method:'POST',redirect:'error',signal:AbortSignal.timeout(6500),
        headers:{Origin:room.origin,Authorization:'Bearer '+room.key}})
      if(r.status===204)return true
    }catch{}
    await sleep(2000+1300*n)
  }
  return false
}

export function installer({dir=data,execute=run,probe=verify}={}){
  let room=readRoom(dir)
  let stage=room?.verified?'done':room?.origin?'pending':'start'
  let accounts=[],busy=false,message='',onboarding=''
  const view=()=>({stage,busy,message,onboarding,accounts,link:linkOf(room)})
  const login=async()=>{
    stage='login'
    let user=await execute(['whoami','--json'])
    if(!user.ok){
      const auth=await execute(['login'])
      if(!auth.ok)throw Error('Sign-in was not completed. Please try again and allow access in the Cloudflare tab.')
      user=await execute(['whoami','--json'])
    }
    if(!user.ok)throw Error('Cloudflare could not confirm your sign-in. Please check your connection.')
    let info
    try{info=JSON.parse(user.out)}catch{throw Error('Could not read the account details. Please try signing in again.')}
    accounts=(info.accounts||[]).filter(a=>accountId(a.id)&&(!room||a.id===room.account)).map(a=>({id:a.id,name:a.name}))
    if(!accounts.length)throw Error(room?'Use the Cloudflare account that created your saved link.':'Please finish creating a Cloudflare account first.')
    stage='ready'
  }
  async function confirmLive(){
    stage='checking'
    if(await probe(room)){
      room.verified=true
      record(dir,room,false)
      stage='done'
    }else stage='pending'
  }
  async function publish(account){
    stage='publishing'
    checkFiles()
    const saved=readRoom(dir)
    if(saved&&saved.account!==account)throw Error('Another account already has a room on this PC. Your link is unchanged.')
    room=saved||newRoom(account)
    if(!saved)record(dir,room,true)
    const result=await execute(deployArgs(room),room.account)
    const output=[result.out,result.err].join('\n')
    if(!result.ok){
      if(/workers\/onboarding|workers\.dev subdomain|10063/i.test(output)){
        onboarding='https://dash.cloudflare.com/'+room.account+'/workers/onboarding'
        throw Error('Cloudflare needs a free workers.dev address first. Choose a name there, then return and press Publish again.')
      }
      if(/authenticate|authentication|unauthorized/i.test(output)){accounts=[];throw Error('Please sign back in with Cloudflare.')}
      if(/billing|paid plan|payment method/i.test(output))throw Error('Cloudflare asked about billing. Stay on the free plan and check your account before retrying.')
      throw Error('Cloudflare did not confirm publication. Check your internet and your Workers Free account, then try again. Your room settings are safe.')
    }
    const origin=workerUrl(room.name,output)
    if(!origin)throw Error('The hosting tool did not return an address. Try Publish again with this same setup.')
    if(room.origin&&room.origin!==origin)throw Error('The hosting address changed. The old link has been preserved on this PC.')
    room.origin=origin
    record(dir,room,false)
    await confirmLive()
  }
  async function act(action,account){
    if(busy||!['login','publish','verify'].includes(action))return false
    if(action==='publish'&&(stage!=='ready'||!accounts.some(a=>a.id===account)))return false
    if(action==='verify'&&!room?.origin)return false
    busy=true;message='';onboarding=''
    try{
      if(action==='login')await login()
      else if(action==='publish')await publish(account)
      else await confirmLive()
      return true
    }catch(error){
      stage=accounts.length?'ready':room?.origin?'pending':'start'
      message=error.message
      return false
    }finally{busy=false}
  }
  return {view,act}
}

function openBrowser(url){
  const p=spawn(join(process.env.SystemRoot,'explorer.exe'),[url],{windowsHide:true,stdio:'ignore'})
  p.on('error',()=>console.log('Open the setup address printed above.'))
  p.unref()
}

export async function serveSetup(options={}){
  checkFiles()
  const setup=installer(options),nonce=hex(32)
  let origin,last=Date.now()
  const staticFiles=new Map([
    ['/',['setup.html','text/html; charset=utf-8']],
    ['/setup.js',['setup.js','text/javascript; charset=utf-8']],
    ['/setup.css',['setup.css','text/css; charset=utf-8']],
    ['/paw.svg',['../dist-online/paw.svg','image/svg+xml']],
    ['/study.ico',['../dist-online/study.ico','image/x-icon']],
    ['/library.jpg',['setup-cover.jpg','image/jpeg']],
  ])
  const server=createServer(async(req,res)=>{
    const reply=(code,body='',type='text/plain')=>{
      res.writeHead(code,{'Content-Type':type,'Cache-Control':'no-store','Referrer-Policy':'no-referrer',
        'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'"})
      res.end(body)
    }
    if('http://'+req.headers.host!==origin)return reply(403)
    if(req.method==='GET'&&staticFiles.has(req.url)){
      const [file,type]=staticFiles.get(req.url)
      try{return reply(200,readFileSync(join(here,file)),type)}catch{return reply(404)}
    }
    if(req.method!=='POST'||req.headers.origin!==origin||req.headers['x-setup-key']!==nonce)return reply(403)
    last=Date.now()
    if(req.url==='/status')return reply(200,JSON.stringify(setup.view()),'application/json')
    if(req.url==='/quit'&&!setup.view().busy){
      reply(200)
      server.close()
      return
    }
    if(!['/login','/publish','/verify'].includes(req.url)||setup.view().busy)return reply(409)
    const action=req.url.slice(1)
    const task=setup.act(action,req.headers['x-account'])
    if(!setup.view().busy&&!await task)return reply(409)
    reply(202)
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  origin='http://127.0.0.1:'+server.address().port
  const timer=setInterval(()=>{
    if(!setup.view().busy&&Date.now()-last>1200000)server.close()
  },60000)
  timer.unref()
  server.on('close',()=>clearInterval(timer))
  return {server,url:origin+'/#'+nonce}
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    if(process.argv.includes('--check')){
      checkFiles()
      const check=await run([...deployArgs(newRoom(hex(16))),'--dry-run'])
      if(!check.ok)throw Error('The local packaging check failed. '+check.err.slice(-550))
      console.log('Local setup check passed. No sign-in or upload was attempted.')
    }else{
      const page=await serveSetup()
      console.log('Study Together setup is open on this computer.\nKeep this window open during setup.\n'+page.url)
      openBrowser(page.url)
    }
  }catch(e){console.error(e.message);process.exitCode=1}
}
