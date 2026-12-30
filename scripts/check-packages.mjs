// Offline Windows distribution checks. Extract to a new, unique temp directory
// outside this project so missing dependencies cannot resolve from the checkout.
import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import {execFileSync,spawn} from 'node:child_process'
import {once} from 'node:events'
import {existsSync} from 'node:fs'
import {mkdtemp,readFile,rm,realpath} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {basename,dirname,join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..')
const scratch=await mkdtemp(join(tmpdir(),'Study Together Check '))
const env={...process.env,LOCALAPPDATA:join(scratch,'test data'),NODE_PATH:'',WRANGLER_SEND_METRICS:'false'}
const online='Study-Together-Online-Setup.zip'
const local='Study-Together-Windows.zip'
function extract(name,folder){
  const program='Add-Type -AssemblyName System.IO.Compression.FileSystem; [System.IO.Compression.ZipFile]::ExtractToDirectory($env:CHECK_ZIP,$env:CHECK_DEST)'
  execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',program],{
    windowsHide:true,env:{...env,CHECK_ZIP:join(root,name),CHECK_DEST:folder},stdio:'inherit'
  })
}
const boot=`
  import {once} from 'node:events'
  const exit=once(process,'message')
  const fail=()=>{throw Error('No sign-in or connection is allowed during this check')}
  if(process.env.EDITION==='online'){
    const {serveSetup}=await import('./online/setup.mjs')
    const {server,url}=await serveSetup({execute:fail,probe:fail})
    process.send({url})
    await exit
    server.close()
  }else{
    const {launch}=await import('./launcher.mjs')
    const app=await launch({port:0,library:true,open:()=>{}})
    await launch({port:app.http.address().port,library:true,open:url=>{process.send({url})}})
    await exit
    await app.close()
  }
  process.disconnect()
`
let browser
const errors=[]
async function check(edition,name){
  console.log('Extracting '+name)
  const folder=join(scratch,edition+' package')
  extract(name,folder)
  const app=join(folder,'app'),runtime=join(app,'.runtime','node.exe')
  const commands=edition==='local'?['Open AUC Library.cmd','Start Study Together.cmd']:['Set up our link.cmd']
  for(const file of commands)assert.ok(existsSync(join(folder,file)),file)
  for(const file of ['library.js','engine.js','delivery.js','together.js','harvest.js','learning.js',...(edition==='local'?['launcher.mjs','server.mjs','dist/index.html']:['dist-online/index.html','online/setup.mjs','online/worker.js','online/wrangler.jsonc'])]){
    assert.deepEqual(await readFile(join(app,file)),await readFile(join(root,file)),file)
  }
  if(edition==='online'){
    execFileSync(runtime,['online/setup.mjs','--check'],{cwd:app,windowsHide:true,stdio:'inherit',env})
  }
  browser=await chromium.launch({channel:existsSync(chromium.executablePath())?undefined:'msedge',
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--mute-audio']})
  const page=await browser.newPage({viewport:{width:1200,height:800}})
  page.setDefaultTimeout(40000)
  page.on('pageerror',e=>errors.push(e.message))
  await page.route(/^https?:\/\//,route=>{
    const u=new URL(route.request().url())
    if(['localhost','127.0.0.1'].includes(u.hostname))return route.continue()
    errors.push('Unexpected remote request to '+u.hostname)
    return route.abort()
  })
  const guide=pathToFileURL(join(folder,'Start here.html')).href
  await page.context().setOffline(true)
  await page.goto(guide)
  assert.ok(await page.isVisible('#'+edition))
  assert.ok(!await page.isVisible(edition==='local'?'#online':'#local'))
  assert.ok(await page.evaluate(()=>[...document.images].every(i=>i.complete&&i.naturalWidth>0)))
  for(const width of [1200,375]){
    await page.setViewportSize({width,height:800})
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    if(process.env.STUDY_SHOTS==='1')await page.screenshot({path:join(root,'.preview','manual-'+edition+'-'+width+'.jpg'),quality:90})
  }
  await page.context().setOffline(false)
  await page.setViewportSize({width:1040,height:730})
  const proc=spawn(runtime,['--disable-warning=ExperimentalWarning','--input-type=module','--eval',boot],{
    cwd:app,windowsHide:true,env:{...env,EDITION:edition},stdio:['ignore','ignore','inherit','ipc']
  })
  try{
    const [{url}]=await once(proc,'message',{signal:AbortSignal.timeout(24000)})
    await page.goto(url)
    if(edition==='local'){
      assert.equal(new URL(url).search,'?place=auc')
      await page.waitForSelector('#loading[hidden]',{state:'attached'})
      assert.match(await page.innerText('#zone'),/Plaza/)
      await page.locator('#location').click()
      assert.equal(await page.locator('.floorTabs button').count(),5)
      await page.locator('[data-floor=auc3]').click()
      await page.locator('#levelGo').click()
      await page.locator('#zone').filter({hasText:'Rare Books'}).waitFor()
      await page.locator('#study').click()
      assert.equal(await page.locator('#seatChoice option').count(),28)
    }else{
      await page.waitForSelector('#login:visible')
      assert.ok(!await page.isVisible('#publish'))
      assert.ok(!existsSync(join(env.LOCALAPPDATA,'Study Together','room-setup.json')))
      assert.equal(await page.locator('h1').innerText(),'One link for two.')
      assert.ok(await page.evaluate(()=>[...document.images].every(i=>i.complete&&i.naturalWidth>0)))
    }
    assert.deepEqual(errors,[])
    console.log('Passed '+edition+' guide, bundled runtime and browser checks')
  }finally{
    await page.close()
    if(proc.connected){
      const done=once(proc,'exit',{signal:AbortSignal.timeout(12000)})
      proc.send('stop')
      const [status]=await done
      assert.equal(status,0)
    }
    await browser.close()
    browser=null
  }
}
try{
  if(process.platform!=='win32')throw Error('Use Windows to test the Windows builds')
  await check('local',local)
  await check('online',online)
}finally{
  await browser?.close()
  const actual=await realpath(scratch)
  if(dirname(actual)===(await realpath(tmpdir()))&&basename(actual)===basename(scratch)&&basename(actual).startsWith('Study Together Check ')){
    await rm(actual,{recursive:true,force:true,maxRetries:5,retryDelay:500})
  }
}
