import assert from 'node:assert/strict'
import {once} from 'node:events'
import {existsSync} from 'node:fs'
import {mkdtemp,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import test from 'node:test'
import {chromium} from '@playwright/test'
import {createStudyServer} from '../server.mjs'

test('two friends tick different LOs, earn a joint reward, carry a tree and return', {timeout:210000},async t=>{
  const dataDir=await mkdtemp(join(tmpdir(),'garden-game-'))
  let start=Date.UTC(2026,11,28,10)
  const app=createStudyServer({dataDir,now:()=>start})
  let browser
  const errors=[],pages=[]
  t.after(async()=>{
    if(t.passed===false)for(const page of pages)if(!page.isClosed())t.diagnostic((await page.locator('body').innerText()).slice(-700))
    if(errors.length)t.diagnostic(errors.join('\n'))
    await browser?.close()
    await app.close()
    await rm(dataDir,{recursive:true,force:true})
  })
  app.http.listen(0,'127.0.0.1')
  await once(app.http,'listening')
  browser=await chromium.launch({channel:process.platform==='win32'&&!existsSync(chromium.executablePath())?'msedge':undefined,
    args:['--enable-unsafe-swiftshader','--mute-audio']})
  const tap=(p,selector)=>p.locator(selector).first().evaluate(el=>{
    if(el.disabled||el.hidden)throw Error('Inactive control '+el.id)
    el.click()
  })
  const wait=(p,selector,text)=>p.locator(selector).filter({hasText:text}).first().waitFor({state:'attached'})
  async function open(url,viewport){
    const p=await browser.newPage({viewport,timezoneId:'Africa/Cairo'})
    p.on('pageerror',e=>errors.push(e.stack))
    pages.push(p)
    p.setDefaultTimeout(30000)
    await p.goto(url)
    await wait(p,'#loading[hidden]')
    return p
  }
  const a=await open('http://127.0.0.1:'+app.http.address().port,{width:1000,height:700})
  const room=a.url()
  const b=await open(room,{width:390,height:780})
  const shot=async(p,name)=>{
    if(process.env.STUDY_SCREENSHOTS)await p.screenshot({path:join(process.env.STUDY_SCREENSHOTS,name+'.png')})
  }
  await wait(a,'#count','2 here')
  for(const p of pages){
    await tap(p,p===a?'#passport':'#study')
    await tap(p,'#learningOpen')
    await wait(p,'#loOverall','0/54')
  }
  await tap(a,'.lo-check[data-index="0"]')
  await wait(b,'#loOverall','1/54')
  await tap(b,'.lo-check[data-index="1"]')
  await a.waitForFunction(()=>document.querySelectorAll('#loOverall .lo-stat').length===2&&
    [...document.querySelectorAll('#loOverall .lo-stat')].every(el=>el.innerText.includes('1/54')))
  await shot(a,'learning')
  for(const p of pages){
    await tap(p,'#close')
    await tap(p,'#study')
    await tap(p,'#openDaily')
    await p.fill('#dailyMinutes',p===a?'1':'2')
    await tap(p,'#dailySave')
    await wait(p,'#session')
    await tap(p,'#clock [data-key=timer]')
    await p.fill('#minutes',p===a?'1':'2')
    await tap(p,'#start')
    await wait(p,'#live:not([hidden])')
  }
  start+=60000
  await wait(a,'#panelTitle','Session complete')
  await wait(b,'#duo','2m / 3m')
  await shot(b,'duo-phone')
  assert.equal(await b.locator('#plotGift').isVisible(),false)
  start+=60000
  await wait(b,'#panelTitle','Session complete')
  for(const p of pages){
    await wait(p,'#duo','Goal reached')
    await tap(p,'#walk')
    await wait(p,'#overlay[hidden]')
    await tap(p,'#plotGift')
    await wait(p,'.plotReveal')
    assert.equal(await p.locator('.plotReveal article').count(),2)
    await tap(p,'#close')
    await tap(p,'#map')
    await tap(p,'[data-place=plot]')
    await wait(p,'#zone','Our Garden')
    await wait(p,'#overlay[hidden]')
  }
  const tree='[data-deliver="welcome-plum"]'
  await tap(a,'#plotCollection')
  await tap(a,tree)
  await wait(b,'#plotName','Sugar plum')
  await Promise.all([tap(a,'#plotGrabL'),tap(b,'#plotGrabR')])
  for(const p of pages)await wait(p,'#plotStatus','Carrying')
  await tap(a,'#plotLeft')
  await wait(b,'#plotBalance',/1[45]°/)
  // Both real clients move their own avatars. A green preview on both
  // screens proves the object followed them off the reserved delivery area.
  await Promise.all(pages.map(p=>p.keyboard.down('w')))
  try{await Promise.all(pages.map(p=>wait(p,'#plotPlace:enabled')))}
  finally{await Promise.all(pages.map(p=>p.keyboard.up('w')))}
  await shot(a,'carry')
  await shot(b,'carry-phone')
  await tap(b,'#plotRelease')
  await wait(a,'#plotStatus','Two players')
  await tap(a,'#plotReset')
  await wait(b,'#plotBody[hidden]')
  await tap(b,'#plotCollection')
  await tap(b,tree)
  await tap(b,'#plotAssist')
  await wait(b,'#plotStatus','Solo')
  await tap(b,'#plotGrabR')
  await wait(a,'#plotStatus','In motion')
  await b.keyboard.down('w')
  try{await wait(b,'#plotPlace:enabled')}finally{await b.keyboard.up('w')}
  await tap(b,'#plotPlace')
  await wait(a,'#plotBody[hidden]')
  await shot(a,'planted')
  for(const p of pages)await p.goto('about:blank')
  for(const p of pages){
    await p.goto(p===a?new URL(room).origin:room)
    await wait(p,'#loading[hidden]')
    await wait(p,'#duo','Goal reached')
    await tap(p,'#passport')
    await tap(p,'#learningOpen')
    await wait(p,'#loOverall','1/54')
    assert.equal(await p.locator('.lo-check[data-index="0"]').isChecked(),p===a)
    assert.equal(await p.locator('.lo-check[data-index="1"]').isChecked(),p===b)
    await tap(p,'#close')
    await tap(p,'#duo')
    await tap(p,'#dailyCollection')
    await wait(p,tree,'Move')
    assert.equal(await p.locator('[data-deliver]').count(),5)
  }
  assert.deepEqual(errors,[])
})
