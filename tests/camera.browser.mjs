import assert from 'node:assert/strict'
import test from 'node:test'
import {once} from 'node:events'
import {existsSync} from 'node:fs'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {chromium} from '@playwright/test'
import {createStudyServer} from '../server.mjs'

test('walking down the library aisle scrolls smoothly and reuses the painted scenery', {timeout:120000}, async t=>{
  const dir=await mkdtemp(join(tmpdir(),'study-pan-'))
  const server=createStudyServer({dataDir:dir})
  let browser
  t.after(async()=>{
    await browser?.close()
    await server.close()
    await rm(dir,{recursive:true,force:true})
  })
  server.http.listen(0,'127.0.0.1')
  await once(server.http,'listening')
  browser=await chromium.launch({
    channel:process.platform==='win32'&&!existsSync(chromium.executablePath())?'msedge':undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--mute-audio']
  })
  const page=await browser.newPage({viewport:{width:480,height:540}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,250))})
  await page.addInitScript(()=>{
    // Advance one display interval even on a slow software WebGL driver.
    const raf=window.requestAnimationFrame.bind(window)
    let prev=-1,now=1000,offscreen=false
    window.requestAnimationFrame=cb=>raf(ts=>{
      if(prev!==ts){prev=ts;now+=1000/60}
      cb(now)
    })
    const gl=WebGL2RenderingContext.prototype
    const bind=gl.bindFramebuffer,clear=gl.clear
    gl.bindFramebuffer=function(target,buffer){
      if(this.canvas.id==='world'&&target!==this.READ_FRAMEBUFFER)offscreen=!!buffer
      return bind.apply(this,arguments)
    }
    gl.clear=function(){
      if(this.canvas.id==='world')window[offscreen?'painted':'framesDrawn']++
      return clear.apply(this,arguments)
    }
  })
  await page.goto('http://127.0.0.1:'+server.http.address().port+'/?place=auc')
  await page.waitForSelector('#loading[hidden]',{state:'attached'})
  const result=await page.evaluate(async()=>{
    const tick=()=>new Promise(r=>requestAnimationFrame(r))
    const tag=document.querySelector('.bubble.own').parentNode
    const y=()=>tag.getBoundingClientRect().bottom
    await tick()
    const start=y()
    let last=start,backward=0
    window.framesDrawn=0
    window.painted=0
    document.body.dispatchEvent(new KeyboardEvent('keydown',{code:'ArrowDown',bubbles:true}))
    for(let i=0;i<96;i++){
      await tick()
      const cur=y()
      backward=Math.max(backward,last-cur)
      last=cur
    }
    document.body.dispatchEvent(new KeyboardEvent('keyup',{code:'ArrowDown',bubbles:true}))
    return {frames:window.framesDrawn,paintPasses:window.painted,backward,travel:last-start}
  })
  t.diagnostic(JSON.stringify(result))
  assert.deepEqual(errors,[])
  assert.ok(result.frames>=94,'render on each 60 Hz walking frame')
  assert.ok(result.paintPasses<=8,'reuse the existing background while following')
  assert.ok(result.backward<2,'no sudden backward jumps during straight travel')
  assert.ok(result.travel>25&&result.travel<130,'walk and stay in the central part of the view')
  // A long drag crosses a cache boundary. Returning to the same location
  // must put the name directly above the animal again.
  const tag=page.locator('.tag:has(.bubble.own)')
  const position=()=>tag.evaluate(el=>el.getBoundingClientRect().x)
  const before=await position()
  await page.mouse.move(380,300)
  await page.mouse.down()
  await page.mouse.move(100,300)
  await page.waitForFunction(x=>document.querySelector('.bubble.own').parentNode.getBoundingClientRect().x<x-270,before)
  assert.ok(await page.evaluate(()=>window.painted)>result.paintPasses)
  await page.mouse.move(380,300)
  await page.mouse.up()
  await page.waitForFunction(x=>Math.abs(document.querySelector('.bubble.own').parentNode.getBoundingClientRect().x-x)<2,before)
  if(process.env.STUDY_SHOTS==='1')await page.screenshot({path:'.preview/pan-return.jpg',quality:93})
  assert.deepEqual(errors,[])
})
