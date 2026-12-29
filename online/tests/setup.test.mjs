import assert from 'node:assert/strict'
import test from 'node:test'
import {existsSync} from 'node:fs'
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {createHash} from 'node:crypto'
import {chromium} from '@playwright/test'
import {installer,serveSetup} from '../setup.mjs'

async function fake(t){
  const dir=await mkdtemp(join(tmpdir(),'study-setup-check-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  const id='1'.repeat(32)
  const calls=[]
  let loggedIn=false
  async function execute(args,account){
    calls.push(args)
    const [command]=args
    if(command==='whoami')return {ok:loggedIn,out:JSON.stringify({accounts:[{id,name:'Test account'}]})}
    if(command==='login'){loggedIn=true;return {ok:true}}
    assert.equal(command,'deploy')
    assert.equal(account,id)
    const name=args[args.indexOf('--name')+1]
    return {ok:true,out:'Published to https://'+name+'.example.workers.dev',err:''}
  }
  return {id,calls,dir,execute,probe:async()=>true}
}
test('sign-in and publication are distinct, saved addresses stay the same after an update',async t=>{
  const f=await fake(t)
  const ui=installer(f)
  assert.equal(ui.view().stage,'start')
  assert.ok(!await ui.act('publish',f.id))
  assert.deepEqual(f.calls,[])
  assert.ok(await ui.act('login'))
  assert.deepEqual(f.calls.map(a=>a[0]),['whoami','login','whoami'])
  assert.equal(ui.view().link,'')
  assert.equal(ui.view().stage,'ready')
  assert.ok(!await ui.act('publish','2'.repeat(32)))
  assert.ok(await ui.act('publish',f.id))
  const link=ui.view().link
  assert.match(link,/^https:\/\/study-together-[\da-f]+\.example\.workers\.dev\/#together=[\w-]{43}$/)
  const local=JSON.parse(await readFile(join(f.dir,'room-setup.json'),'utf8'))
  assert.ok(!JSON.stringify(f.calls).includes(local.key))
  assert.ok(f.calls.at(-1).includes('ROOM_DIGEST:'+createHash('sha256').update(local.key).digest('hex')))
  const reopened=installer(f)
  assert.equal(reopened.view().stage,'done')
  assert.equal(reopened.view().link,link)
  await reopened.act('login')
  await reopened.act('publish',f.id)
  assert.equal(reopened.view().link,link)
  await writeFile(join(f.dir,'room-setup.json'),'{}')
  assert.throws(()=>installer(f),/recovery/)
})

test('a delayed address and failed onboarding can be retried without making a new invitation',async t=>{
  const f=await fake(t)
  let first=true,live=false
  const ui=installer({...f,probe:async()=>live,execute:async(...args)=>{
    if(first&&args[0][0]==='deploy'){first=false;return {ok:false,err:'You need to register a workers.dev subdomain'}}
    return f.execute(...args)
  }})
  await ui.act('login')
  assert.equal(await ui.act('publish',f.id),false)
  assert.ok(ui.view().onboarding.endsWith('/workers/onboarding'))
  const saved=JSON.parse(await readFile(join(f.dir,'room-setup.json'),'utf8'))
  assert.equal(ui.view().stage,'ready')
  assert.ok(await ui.act('publish',f.id))
  assert.equal(ui.view().stage,'pending')
  assert.ok(ui.view().link.endsWith(saved.key))
  live=true
  assert.ok(await ui.act('verify'))
  assert.equal(ui.view().stage,'done')
  assert.equal(f.calls.filter(a=>a[0]==='deploy').length,1)
})

test('Windows setup shows a private loopback UI and cannot publish on page load or from other origins',{timeout:60000},async t=>{
  const f=await fake(t)
  const {server,url}=await serveSetup(f)
  const {origin,hash}=new URL(url)
  let browser
  t.after(async()=>{await browser?.close();server.close()})
  for(const path of ['/status','/login','/publish']){
    assert.equal((await fetch(origin+path,{method:'POST',headers:{Origin:origin}})).status,403)
    assert.equal((await fetch(origin+path,{method:'POST',headers:{Origin:'https://another.invalid','X-Setup-Key':hash.slice(1)}})).status,403)
  }
  assert.equal((await fetch(origin+'/setup.mjs')).status,403)
  browser=await chromium.launch({channel:process.platform==='win32'&&!existsSync(chromium.executablePath())?'msedge':undefined})
  const page=await browser.newPage({viewport:{width:1200,height:820}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(url)
  await page.waitForSelector('#login:visible')
  if(process.env.STUDY_SHOTS==='1')await page.screenshot({path:'.preview/setup.jpg',quality:92})
  assert.ok(!await page.isVisible('#publish'))
  assert.equal(f.calls.length,0)
  await page.click('#login')
  await page.waitForSelector('#publish:visible')
  assert.equal(f.calls.filter(a=>a[0]==='deploy').length,0)
  await page.click('#publish')
  await page.waitForSelector('#copy:visible')
  assert.equal(f.calls.filter(a=>a[0]==='deploy').length,1)
  assert.match(await page.getAttribute('#open','href'),/example\.workers\.dev\/#together=/)
  await page.reload()
  await page.waitForSelector('#copy:visible')
  assert.equal(f.calls.filter(a=>a[0]==='deploy').length,1)
  assert.deepEqual(errors,[])
})
