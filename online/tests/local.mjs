import { Miniflare } from 'miniflare'
import { createHash,randomBytes } from 'node:crypto'
import { dirname,resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..')
const config=JSON.parse(readFileSync(resolve(root,'online/wrangler.jsonc'),'utf8'))
export const password=()=>randomBytes(32).toString('base64url')
export const token=()=>randomBytes(24).toString('hex')
export async function simulation(key=password(),persist=false,midnightAt=null){
  const files=['online/worker.js','engine.js','library.js','delivery.js','together.js','harvest.js','learning.js']
  const manifest={
    mainModule:files[0],modulesRoot:root,
    modules:Object.fromEntries(files.map(f=>[f,{type:'esm',contents:readFileSync(resolve(root,f),'utf8')}]))
  }
  if(midnightAt!==null){
    // Shift the test calendar only. The real WebSocket hibernation and alarm
    // scheduler still run on wall time. Nothing here is in the deployed build.
    const shift=Date.UTC(2026,11,30)-midnightAt
    manifest.modules['real-engine.js']=manifest.modules['engine.js']
    manifest.modules['engine.js']={type:'esm',contents:`
      import {calendar as actual} from './real-engine.js'
      export * from './real-engine.js'
      export function calendar(tz){
        const c=actual(tz), shift=${shift}
        return {day:ms=>c.day(ms+shift),midnight:n=>c.midnight(n)-shift}
      }`}
  }
  const mf=new Miniflare({
    host:'127.0.0.1',port:0,telemetry:{enabled:false},enableDevRegistry:false,
    resourcePersistencePath:persist||undefined,
    workers:[{config:{
      name:config.name,compatibilityDate:config.compatibility_date,manifest,
      env:{
        ROOM_DIGEST:{type:'text',value:createHash('sha256').update(key).digest('hex')},
        ROOM:{type:'durable-object',worker:config.name,exportName:'StudyRoom'},ASSETS:{type:'assets'}
      },
      exports:{StudyRoom:{type:'durable-object',storage:'sqlite'}},
      assets:{directory:resolve(root,'dist-online'),hasUserWorker:true,runWorkerFirst:config.assets.run_worker_first},
    }}]
  })
  const url=await mf.ready
  const origin=url.origin
  const post=(secret,from=origin)=>fetch(origin+'/api/entry',{method:'POST',headers:{Origin:from,Authorization:'Bearer '+secret}})
  const evict=()=>mf.unsafeEvictDurableObject(config.name,'StudyRoom',{name:'our-study-room',webSockets:'hibernate'})
  return {key,origin,url:origin+'/#together='+key,mf,post,evict}
}
