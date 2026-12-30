import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as pause } from 'node:timers/promises'
import { once } from 'node:events'
import { planFor } from '../../library.js'
import { password,simulation,token } from './local.mjs'

const request=(s,key=s.key,from=s.origin)=>s.mf.dispatchFetch(s.origin+'/api/room',{
  headers:{Origin:from,Upgrade:'websocket','Sec-WebSocket-Protocol':'study-v1, '+key}
})
async function client(s){
  const response=await request(s)
  assert.equal(response.status,101)
  const socket=response.webSocket
  socket.accept()
  let seq=0
  const queue=[],waiting=new Map()
  socket.addEventListener('message',e=>{
    const value=e.data==='pong'?{event:'pong'}:JSON.parse(e.data)
    if(value.ack)waiting.get(value.ack)?.(value.result)
    else queue.push(value)
  })
  async function send(event,data={}){
    const id=++seq
    const result=new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('Timed out on '+event)),4000)
      waiting.set(id,value=>{clearTimeout(timer);waiting.delete(id);resolve(value)})
    })
    socket.send(JSON.stringify({event,data,id}))
    return result
  }
  async function next(event,match=()=>true,ms=5500){
    for(let until=Date.now()+ms;Date.now()<until;){
      const pos=queue.findIndex(v=>v.event===event&&match(v.data))
      if(pos!==-1)return queue.splice(pos,1)[0].data
      await pause(25)
    }
    throw Error('Event not received: '+event)
  }
  async function close(){
    const closed=once(socket,'close',{signal:AbortSignal.timeout(4000)})
    socket.close(1000,'Returning later')
    await closed
  }
  return {send,next,queue,close,socket,enter:t=>send('enter',{token:t||token(),name:'Mochi',look:{species:'polar'},tz:'Africa/Cairo'})}
}
const at=(zone,n)=>({...planFor(zone).seats[n],zone,seat:zone+'-'+n})

test('public page has no room key and only valid full invitations reach the shared room',async t=>{
  const s=await simulation()
  t.after(()=>s.mf.dispose())
  const html=await (await fetch(s.origin)).text()
  assert.ok(html.includes('Study Together'))
  assert.ok(!html.includes(s.key))
  assert.equal((await fetch(s.origin+'/engine.js')).status,404)
  assert.equal((await fetch(s.origin+'/api/room')).status,403)
  assert.equal((await s.post(password())).status,403)
  assert.equal((await s.post(s.key,'https://unrelated.invalid')).status,403)
  assert.equal((await s.post(s.key)).status,204)
  assert.equal((await request(s,password())).status,403)
  assert.equal((await request(s,s.key,'https://unrelated.invalid')).status,403)
  const user=await client(s)
  assert.equal((await user.send('chat',{text:'test'})).ok,false)
  assert.equal((await user.send('enter',{token:'short'})).ok,false)
  await user.close()
})

test('both arrivals share the same URL, seats, clock, chat, emotes and audio signaling across hibernation',async t=>{
  const s=await simulation()
  t.after(()=>s.mf.dispose())
  const a=await client(s),b=await client(s)
  const one=await a.enter(),two=await b.enter()
  assert.ok(one.ok&&two.ok)
  assert.equal(one.players[0].zone,'auc')
  assert.equal(two.hostId,one.id)
  assert.deepEqual(two.players.map(p=>p.name),['Mochi','Coco'])
  assert.equal((await a.next('player')).id,two.id)
  assert.ok((await a.send('move',{x:-18,z:6,yaw:.4})).ok)
  assert.equal((await b.next('move')).x,-18)
  assert.ok((await a.send('place',at('auc',4))).ok)
  assert.equal((await b.send('place',at('auc',4))).ok,false)
  assert.ok((await b.send('place',at('auc',5))).ok)
  assert.ok((await a.send('change',{name:'Rosa',look:{hat:'berry'},voice:true})).ok)
  assert.ok((await b.send('change',{voice:true})).ok)
  assert.ok((await a.send('signal',{to:two.id,data:{candidate:{candidate:'test'}}})).ok)
  assert.equal((await b.next('signal')).from,one.id)
  assert.ok((await a.send('chat',{text:'At the blue lounge'})).ok)
  assert.equal((await b.next('chat')).text,'At the blue lounge')
  assert.ok((await a.send('study',{subject:'Egyptology',tool:'notebook',seconds:3})).ok)
  assert.equal((await b.next('player',p=>p.study)).study.subject,'Egyptology')
  await s.evict()
  a.socket.send('ping')
  await a.next('pong')
  assert.ok((await b.send('emote',{kind:'heart',target:one.id})).ok)
  assert.equal((await a.next('emote')).kind,'heart')
  const complete=await b.next('player',p=>p.id===one.id&&!p.study&&p.stats.total>0,9000)
  assert.equal(complete.stats.total,3)
  assert.equal(complete.stats.streak,1)
  assert.equal(complete.stats.stars,1)
  assert.equal(complete.name,'Rosa')
  assert.equal(complete.seat,'auc-4')
  assert.equal(complete.look.hat,'berry')
  assert.equal((await b.send('place',at('auc2',0))).player.voice,false)
  assert.equal((await b.send('change',{voice:true})).ok,false)
  assert.ok((await b.send('chat',{text:'Silent but still here'})).ok)
  assert.equal((await a.next('chat',m=>m.id===two.id)).text,'Silent but still here')
  await a.close()
  await b.next('left',p=>p.id===one.id)
  assert.ok((await b.send('place',at('auc',4))).ok)
  await b.close()
})

test('a late arrival and a focus change after hibernation preserve both study animations and timers',async t=>{
  const s=await simulation()
  t.after(()=>s.mf.dispose())
  const a=await client(s),b=await client(s)
  const one=await a.enter(),two=await b.enter()
  await a.send('place',at('auc',4))
  await b.send('place',at('auc',5))
  const notes=(await a.send('study',{subject:'Calligraphy',tool:'notebook',seconds:1500})).player.study
  const work=(await b.send('study',{subject:'Physics',tool:'laptop'})).player.study
  await s.evict()
  const c=await client(s)
  const arrival=await c.enter()
  assert.deepEqual(arrival.players.find(p=>p.id===one.id).study,notes)
  assert.deepEqual(arrival.players.find(p=>p.id===two.id).study,work)
  await s.evict()
  const changed=await b.send('change',{mode:'dnd'})
  assert.deepEqual(changed.player.study,work)
  assert.deepEqual((await a.next('player',p=>p.id===two.id&&p.mode==='dnd')).study,work)
  await c.close();await b.close();await a.close()
})

test('midnight wakes an idle room and refreshes the day without losing the ongoing study session',async t=>{
  const midnight=Date.now()+5500
  const s=await simulation(password(),false,midnight)
  t.after(()=>s.mf.dispose())
  const a=await client(s)
  const first=await a.send('enter',{token:token(),name:'Dalia',look:{species:'graycat'},tz:'UTC'})
  assert.equal(first.players[0].stats.todayStart,midnight-86400000)
  await a.send('place',at('auc2',2))
  const start=(await a.send('study',{subject:'Architecture',tool:'laptop'})).player.study
  await s.evict()
  const next=await a.next('player',p=>p.stats.todayStart===midnight,10000)
  assert.deepEqual(next.study,start)
  assert.equal(next.stats.today,0)
  await pause(1150)
  const ended=(await a.send('stop')).player.stats
  assert.ok(ended.today>=1&&ended.today<ended.total)
  assert.equal(ended.streak,2)
  await a.close()
})

test('reopen after both leave and a full local restart, including the first guest with creator offline',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'study-offline-check-'))
  const key=password(),ta=token(),tb=token()
  let s=await simulation(key,dir)
  t.after(async()=>{
    await s.mf.dispose()
    await rm(dir,{recursive:true,force:true})
  })
  const a=await client(s)
  assert.ok((await a.enter(ta)).ok)
  assert.ok((await a.send('change',{name:'Panda',look:{species:'panda'}})).ok)
  await a.close()
  const b=await client(s)
  const arrival=await b.enter(tb)
  assert.equal(arrival.players.length,1)
  assert.equal(arrival.players[0].name,'Coco')
  await b.send('chat',{text:'A note for this visit only'})
  await b.send('change',{name:'Honey',goal:'Study at AUC',look:{species:'graycat'}})
  await b.send('place',at('auc3',0))
  assert.equal((await b.send('spot',{seat:'auc3-0',from:null})).spot,'auc3-0')
  await b.send('study',{subject:'Calculus',tool:'laptop'})
  await pause(1200)
  await b.close()
  await s.mf.dispose()
  s=await simulation(key,dir)
  const c=await client(s),returning=await c.enter(tb)
  const p=returning.players[0]
  assert.equal(returning.spot,'auc3-0')
  assert.equal(p.name,'Honey')
  assert.equal(p.look.species,'graycat')
  assert.equal(p.goal,'Study at AUC')
  assert.equal(p.seat,null)
  assert.equal(p.stats.recent[0].subject,'Calculus')
  assert.ok(p.stats.today>=1)
  assert.deepEqual(returning.messages,[])
  const d=await client(s)
  const first=await d.enter(ta)
  assert.equal(first.spot,'auc3-0')
  assert.equal(first.players.length,2)
  assert.equal(first.players.find(p=>p.id===first.id).name,'Panda')
  await d.close();await c.close()
})


test('checklists, targets and garden survive Worker sleep and re-entry',async t=>{
  const s=await simulation()
  t.after(()=>s.mf.dispose())
  const a=await client(s),b=await client(s)
  const key=token(),friend=token()
  const one=await a.enter(key)
  await b.enter(friend)
  assert.equal(one.players[0].learning.items.length,54)
  assert.ok((await a.send('learning',{action:'check',index:0,done:true,revision:0})).ok)
  assert.equal((await b.next('player',p=>p.learning.revision===1)).learning.items[0].done,true)
  await a.send('goal',{minutes:60})
  await b.send('goal',{minutes:120})
  await a.send('place',{zone:'plot',x:-1.25,z:4,yaw:0,seat:null})
  const id='welcome-plum'
  for(const op of ['deliver','assist','grab'])assert.ok((await a.send('cargo',{id,op,side:-1})).ok)
  await a.send('move',{x:-1.25,z:0,yaw:0})
  await b.next('cargo',p=>p.z<.25)
  const result=await a.send('cargo',{id,op:'place',snap:true})
  assert.ok(result.ok,result.error)
  await b.next('cargo',p=>p.placed)
  await s.evict()
  const c=await client(s)
  const join=await c.enter()
  assert.equal(join.players.find(p=>p.id===one.id).learning.items[0].done,true)
  assert.equal(join.garden.items[0].placed,true)
  assert.deepEqual(join.garden.goals.people.map(p=>p.target),[3600,7200])
  await c.close();await a.close();await b.close()
  const again=await client(s)
  const snapshot=await again.enter(friend)
  assert.equal(snapshot.players[0].learning.items[0].done,false)
  assert.equal(snapshot.garden.items[0].placed,true)
  assert.equal(snapshot.garden.goals.people[1].id,snapshot.id)
  await again.close()
})

test('hosted weekly and daily tasks survive hibernation and reopen with the same passport',async t=>{
  const s=await simulation()
  t.after(()=>s.mf.dispose())
  const a=await client(s),b=await client(s),passport=token()
  const {id}=await a.enter(passport)
  await b.enter()
  const week='2026-12-28',query={id,week}
  const weekly=await a.send('plan',{...query,op:'add',revision:0,day:'',text:'Read chapter 1'})
  assert.ok(weekly.ok,weekly.error)
  assert.deepEqual(await b.next('planChanged'),{id,week,revision:1})
  await s.evict()
  assert.deepEqual((await b.send('plan',query)).plan,weekly.plan)
  const entry={...query,op:'add',revision:1,day:'2027-01-03',text:'Summarize chapter 1'}
  assert.equal((await b.send('plan',entry)).ok,false)
  const daily=await a.send('plan',entry)
  assert.ok(daily.ok,daily.error)
  assert.equal(daily.plan.tasks.length,2)
  assert.ok((await a.send('typing',{active:true})).ok)
  assert.deepEqual(await b.next('typing'),{id,active:true})
  await a.close()
  await b.close()
  await s.evict()
  const again=await client(s)
  const snapshot=await again.enter(passport)
  assert.deepEqual((await again.send('plan',{id:snapshot.id,week})).plan,daily.plan)
  assert.deepEqual(snapshot.messages,[])
  await again.close()
})
