import assert from 'node:assert/strict'
import {once} from 'node:events'
import {existsSync} from 'node:fs'
import {mkdtemp, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import test from 'node:test'
import {chromium} from '@playwright/test'
import {createStudyServer} from '../server.mjs'
import {planFor} from '../library.js'

test('explore AUC with real world taps, both lifts, stairwell, exhibition, print desk and pond', {timeout:225000},async t=>{
  const dataDir=await mkdtemp(join(tmpdir(),'study-library-'))
  const server=createStudyServer({dataDir})
  let browser,page
  const errors=[]
  t.after(async()=>{
    if(errors.length)t.diagnostic(errors.join('\n'))
    if(page&&t.passed===false)t.diagnostic((await page.locator('body').innerText()).slice(0,500))
    await browser?.close()
    await server.close()
    await rm(dataDir,{recursive:true,force:true})
  })
  server.http.listen(0,'127.0.0.1')
  await once(server.http,'listening')
  const url='http://127.0.0.1:'+server.http.address().port
  browser=await chromium.launch({
    channel:process.platform==='win32'&&!existsSync(chromium.executablePath())?'msedge':undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--mute-audio']
  })
  const width=1024,height=700
  page=await browser.newPage({viewport:{width,height},hasTouch:true})
  page.setDefaultTimeout(16000)
  page.on('pageerror',e=>errors.push(e.stack))
  if(process.env.STUDY_TAPS){
    await page.addInitScript(()=>{
      for(const type of ['pointerdown','pointerup','click'])document.addEventListener(type,e=>{
        if(e.isTrusted) console.log(type,e.target.id||e.target.className||e.target.nodeName,Math.round(e.clientX),Math.round(e.clientY),document.querySelector('#panelTitle')?.textContent)
      },true)
    })
    page.on('console',m=>{if(m.type()==='log')console.log(m.text())})
  }
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,270))})
  const wait=sel=>page.waitForSelector(sel,{state:'attached'})
  const tap=sel=>page.locator(sel).tap()
  const press=sel=>page.evaluate(sel=>document.querySelector(sel).click(),sel)
  const text=(sel,part)=>page.locator(sel).filter({hasText:part}).first().waitFor({state:'visible'})
  const dismiss=async()=>{await press('#close');await wait('#overlay[hidden]')}
  const frame=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
  let plan=planFor('auc'),focus
  const visit=async(id,name)=>{
    plan=planFor(id)
    const index=plan.landmarks.findIndex(m=>m.title===name)
    assert.ok(index>=0,name)
    await press('#location')
    await press('[data-floor="'+id+'"]')
    await press('button[data-mark="'+index+'"]')
    await wait('#overlay[hidden]')
    await text('#zone',plan.short)
    focus=plan.landmarks[index]
    await frame()
  }
  // The projected center of each landmark should be tappable in the 3D scene.
  async function object(kind){
    const obj=plan.actions.find(a=>a.kind===kind)
    const scale=Math.min(width/21,height/12.65)
    const x=obj.x-Math.round(focus.x*4)/4,z=obj.z-Math.round(focus.z*4)/4
    const c=Math.cos(plan.angle),s=Math.sin(plan.angle)
    const px=width/2+scale*(x*c-z*s)
    const py=height/2+scale*(.616*(x*s+z*c)-.788*(obj.h-1.44))
    await page.touchscreen.tap(px,py)
  }
  await page.goto(url)
  await wait('#loading[hidden]')
  await tap('#map')
  await tap('[data-place=auc]')
  await text('#zone','AUC · Plaza')
  await frame()
  await tap('#location')
  assert.equal(await page.locator('.floorTabs button').count(),5)
  await dismiss()
  await visit('auc','Lifts & stairs')
  await object('lift')
  await wait('.guide')
  await dismiss()
  await object('express')
  await text('#zone','Rare Books')
  await visit('auc3','Exhibition')
  await object('folio')
  await text('.artControls h3','Nile atlas')
  await press('#next')
  await text('.artControls h3','Illuminated pages')
  await dismiss()
  await visit('auc','Lifts & stairs')
  await object('stairs')
  await wait('#step2')
  await press('#step2')
  await text('#zone','Quiet')
  await visit('auc1','Lifts & stairs')
  await object('stairs')
  await wait('#step3')
  await press('#step3')
  await text('#zone','Silent')
  await press('#voice')
  await text('#toast','Silent floor')
  await press('#study')
  assert.equal(await page.locator('#seatChoice option').count(),planFor('auc2').seats.length)
  await dismiss()
  await visit('auc','Cairo gallery')
  await object('art')
  await text('#panelTitle','Glimpses of Cairo')
  await dismiss()
  await object('book')
  await wait('#note')
  await page.fill('#note','We will study here one day')
  await press('#shareNote')
  await wait('#overlay[hidden]')
  await press('#chat')
  await text('#messages','We will study here one day')
  await press('#chatClose')
  await visit('auc','Help desk')
  await object('print')
  await wait('#downloadCard')
  const download=page.waitForEvent('download')
  await tap('#downloadCard')
  assert.equal((await download).suggestedFilename(),'My-AUC-study-card.png')
  await dismiss()
  await visit('auc','Entrance')
  await object('exit')
  await wait('[data-place=auc]')
  await dismiss()
  await visit('aucG','Lotus pool')
  await object('wish')
  await text('#panelTitle','The lotus pool')
  await dismiss()
  await visit('aucG','Palm terrace')
  await tap('#location')
  await tap('#walking')
  await wait('#walking[aria-pressed=true]')
  const poolIndex=plan.landmarks.findIndex(l=>l.title==='Lotus pool')
  await tap('button[data-mark="'+poolIndex+'"]')
  await wait('#overlay[hidden]')
  await page.locator('.hotspot').filter({hasText:'Make a wish'}).waitFor({state:'visible',timeout:48000})
  await visit('aucG','Window pods')
  await press('#sit')
  await wait('#sit[title="Stand up"]')
  await press('#sit')
  await wait('#sit[title="Sit down"]')
  await visit('auc','Blue lounge')
  const own='.tag:has(.bubble.own)'
  const start=await page.locator(own).boundingBox()
  await page.keyboard.down('ArrowDown')
  await page.waitForFunction(([sel,y])=>document.querySelector(sel).getBoundingClientRect().y>y+10,[own,start.y])
  await page.keyboard.up('ArrowDown')
  await press('#map')
  await press('[data-place=cafe]')
  await text('#zone','Honey Café')
  await tap('#location')
  await wait('[data-place=auc]')
  await dismiss()
  await page.goto(url+'/?place=auc')
  await text('#zone','AUC · Plaza')
  assert.deepEqual(errors,[])
})
