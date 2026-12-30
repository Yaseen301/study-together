import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { io } from 'socket.io-client'
import { createStudyServer } from '../server.mjs'
import { floorIds,planFor } from '../library.js'

// Every test runs real sockets against a private server, port and database.
async function world(t) {
  const base = await mkdtemp(join(tmpdir(), 'study-together-'))
  const distDir = join(base, 'dist')
  await mkdir(distDir)
  let server, url, clock = Date.parse('2025-03-09T04:50:00Z')
  const sockets = []
  async function restart() {
    if (server) await server.close()
    server = createStudyServer({ dataDir: join(base, '.data'), distDir, now: () => clock })
    server.http.listen(0, '127.0.0.1')
    await once(server.http, 'listening')
    url = 'http://127.0.0.1:' + server.http.address().port
  }
  await restart()
  t.after(async () => {
    for (const socket of sockets) socket.close()
    await server.close()
    await rm(base, { force: true, recursive: true })
  })
  return {
    distDir, restart, url,
    advance(seconds) { clock += seconds * 1000 },
    set(date) { clock = Date.parse(date) },
    async client(name = 'Berry', token = randomUUID()) {
      const socket = io(url, { transports: ['websocket'], forceNew: true, reconnection: false })
      sockets.push(socket)
      await once(socket, 'connect', { signal: AbortSignal.timeout(3000) })
      const send = (event, data = {}) => socket.timeout(3000).emitWithAck(event, data)
      const wait = event => once(socket, event, { signal: AbortSignal.timeout(3000) }).then(([payload]) => payload)
      return {
        socket, send, wait,
        enter: code => send('enter', { name, token, code, tz: 'America/New_York', look: { species: 'pink' } }),
      }
    },
  }
}

const chair = { x: 1, z: -2, yaw: 1.5, zone: 'cafe', seat: 'cafe-1' }
const study = { subject: 'Calculus', tool: 'notebook' }

test('Our spot is shared, scoped to a room and remembered without occupying the chairs',async t=>{
  const w=await world(t)
  const a=await w.client(),b=await w.client()
  const {code,spot}=await a.enter()
  assert.equal(spot,null)
  const other=await b.enter()
  const first={...planFor('auc3').seats[1],zone:'auc3',seat:'auc3-1'}
  assert.equal((await a.send('spot',{seat:first.seat,from:null})).ok,false)
  assert.ok((await a.send('place',first)).ok)
  assert.equal((await a.send('spot',{seat:first.seat,from:null})).spot,'auc3-0')
  assert.equal((await b.enter(other.code)).spot,null)
  assert.equal((await b.enter(code)).spot,'auc3-0')
  assert.equal((await b.send('spot',{seat:null,from:null})).ok,false)
  await w.restart()
  const c=await w.client(),d=await w.client()
  assert.equal((await c.enter(code)).spot,'auc3-0')
  assert.equal((await d.enter(code)).spot,'auc3-0')
  assert.ok((await d.send('place',first)).ok)
  const evt=c.wait('spot')
  assert.ok((await d.send('spot',{seat:null,from:'auc3-0'})).ok)
  assert.equal((await evt).spot,null)
})

test('all AUC floors support distant walks and paired study, with private assignments and silent-floor voice off',async t=>{
  const w=await world(t)
  const a=await w.client('Mochi'),b=await w.client('Coco')
  const {code}=await a.enter()
  await b.enter(code)
  for(const id of floorIds){
    const plan=planFor(id)
    const first=plan.seats.length-2
    const pair=n=>({zone:id,seat:id+'-'+n,...plan.seats[n]})
    assert.equal((await a.send('place',pair(first))).ok,true)
    assert.equal((await b.send('place',pair(first+1))).ok,true)
    assert.equal((await b.send('place',pair(first))).ok,false)
    const {player}=await a.send('study',study)
    assert.equal(player.seat,id+'-'+first)
    w.advance(60)
    assert.equal((await a.send('stop')).player.study,null)
    assert.ok((await a.send('place',{zone:id,x:0,z:-6.5,yaw:.25,seat:null})).ok)
    const move=b.wait('move')
    assert.ok((await a.send('move',{x:-18,z:12.31,yaw:.45})).ok)
    assert.equal((await move).x,-18)
    if(id==='auc2')assert.equal((await b.send('change',{voice:true})).ok,false)
    await new Promise(resolve=>setTimeout(resolve,380))
  }
  const result=await a.send('change',{mode:'focus'})
  assert.equal(result.player.stats.today,300)
  assert.equal((await a.send('place',{...planFor('aucG').seats[0],seat:'auc-0',zone:'aucG'})).ok,false)
  assert.equal((await a.send('place',{zone:'aucG',seat:'aucG-67',x:0,z:0,yaw:0})).ok,false)
})

test('rooms isolate movement, study state, emotes, messages and voice signaling', async t => {
  const w = await world(t)
  const key = randomUUID()
  const a = await w.client('Mochi', key)
  const b = await w.client('Plum')
  const c = await w.client('Mint')
  const first = await a.enter()
  assert.match(first.code, /^[A-HJ-NP-Z2-9]{6}$/)
  assert.equal(first.players.length, 1)
  assert.equal(JSON.stringify(first).includes(key), false)
  const other = await c.enter()
  assert.notEqual(first.code, other.code)
  const leaked = []
  c.socket.onAny(event => leaked.push(event))
  const joined = a.wait('player')
  const second = await b.enter(first.code.toLowerCase())
  assert.equal(second.players.length, 2)
  const [p, q] = second.players
  assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 1.3)
  assert.equal((await joined).id, second.id)
  const moved = a.wait('move')
  const step = { x: 3, z: 4, yaw: 0.4 }
  await b.send('move', step)
  assert.deepEqual(await moved, { ...step, id: second.id })
  const update = b.wait('player')
  await a.send('change', { mode: 'dnd', name: 'Lou', look: { hat: 'bow' }, voice: true })
  const player = await update
  assert.equal(player.mode, 'dnd')
  assert.equal(player.voice, false)
  assert.deepEqual(player.look, { species: 'pink', hat: 'bow' })
  assert.equal((await a.send('place', chair)).ok, true)
  assert.equal((await b.send('place', chair)).ok, false)
  assert.equal((await a.send('move', step)).ok, false)
  const studying = a.wait('player')
  const started = await a.send('study', study)
  assert.equal((await studying).study.subject, study.subject)
  assert.equal(started.player.study.startedAt, first.now)
  const message = a.wait('chat')
  const echo = b.wait('chat')
  await b.send('chat', { text: '  Good luck!  ' })
  assert.deepEqual(await message, await echo)
  assert.equal((await message).text, 'Good luck!')
  const hug = b.wait('emote')
  await a.send('emote', { kind: 'hug', target: second.id })
  assert.deepEqual(await hug, { kind: 'hug', target: second.id, id: first.id })
  assert.equal((await b.send('signal',{to:first.id,data:{}})).ok,false)
  await a.send('change',{mode:'open',voice:true})
  await b.send('change',{voice:true})
  const voice = a.wait('signal')
  const data = { candidate: 'ice' }
  await b.send('signal', { to: first.id, data })
  assert.deepEqual(await voice, { from: second.id, data })
  assert.equal((await a.send('signal', { to: other.id, data })).ok, false)
  assert.equal((await a.send('emote', { kind: 'hug', target: other.id })).ok, false)
  assert.equal((await c.send('move', step)).ok, true)
  assert.deepEqual(leaked, [])
  const left = a.wait('left')
  const switched = await b.enter(other.code)
  assert.equal((await left).id, second.id)
  assert.equal(switched.messages.length, 0)
  assert.equal((await b.enter(first.code)).messages[0].text, 'Good luck!')
})

test('server clock splits days across DST, starts weeks on Monday and saves on standing', async t => {
  const w = await world(t)
  const a = await w.client()
  await a.enter()
  assert.equal((await a.send('study', study)).ok, false)
  await a.send('place', chair)
  await a.send('study', study)
  assert.equal((await a.send('study', study)).ok, false)
  w.set('2025-03-10T04:10:00Z') // Saturday 23:50 to Monday 00:10, with a 23-hour Sunday
  const { player } = await a.send('place', { ...chair, seat: null })
  assert.equal(player.study, null)
  assert.equal(player.stats.week, 600)
  assert.equal(player.stats.today, 600)
  assert.equal(player.stats.streak, 3)
  assert.deepEqual(player.stats.days, [600, 0, 0, 0, 0, 0, 0])
  assert.equal(player.stats.todayStart, Date.parse('2025-03-10T04:00:00Z'))
  assert.equal(player.stats.weekStart, player.stats.todayStart)
  assert.deepEqual(player.stats.recent, [
    { subject: 'Calculus', seconds: 84000, at: Date.parse('2025-03-09T04:50:00Z') },
  ])
  await a.send('place', { ...chair, zone: 'garden', seat: 'garden-0' })
  await a.send('study', { subject: 'Drawing', tool: 'laptop' })
  w.advance(60)
  const ended = await a.send('stop')
  assert.equal(ended.player.stats.today, 660)
  assert.equal(ended.player.stats.recent[0].subject, 'Drawing')
  assert.equal((await a.send('stop')).player.stats.today, 660)
})

test('profiles, all six zones, automatic timers, rewards and exact deadlines', async t => {
  const w = await world(t)
  const token = randomUUID()
  const a = await w.client('Fern', token)
  const b = await w.client()
  const fields = { goal: 'Read a chapter', pose: 'wave', joined: 1700000000000 }
  const { code, players } = await a.send('enter', { token, name: 'Fern', ...fields })
  for (const [key, value] of Object.entries(fields)) assert.equal(players[0][key], value)
  const update = { goal: 'Practice fractions', pose: 'sleep', joined: 1690000000000 }
  const changed = await a.send('change', update)
  for (const [key, value] of Object.entries(update)) assert.equal(changed.player[key], value)
  for (const zone of ['cafe', 'garden', 'room', 'plaza', 'street', 'classroom']) {
    const { player } = await a.send('place', { ...chair, zone, seat: zone + '-2' })
    assert.equal(player.zone, zone)
    assert.equal(player.seat, zone + '-2')
  }
  for (const seconds of [-1, 1.1, '60', 14401]) {
    assert.equal((await a.send('study', { ...study, seconds })).ok, false)
  }
  const timed = await a.send('study', { ...study, seconds: 61 })
  assert.equal(timed.player.study.seconds, 61)
  const joined = a.wait('player')
  await b.enter(code)
  await joined
  const sender = a.wait('player')
  const observer = b.wait('player')
  w.advance(100)
  const complete = await sender
  assert.deepEqual(complete, await observer)
  assert.equal(complete.study, null)
  assert.equal(complete.seat, 'classroom-2')
  assert.equal(complete.stats.total, 61)
  assert.equal(complete.stats.stars, 2)
  const untimed = await a.send('study', study)
  assert.equal(untimed.player.study.seconds, 0)
  w.advance(60)
  assert.equal((await a.send('stop')).player.stats.stars, 3)
  await a.send('study', { ...study, seconds: 1 })
  const left = b.wait('left')
  w.advance(10)
  a.socket.close()
  await left
  const back = await w.client('Fern', token)
  const snapshot = await back.enter(code)
  const { stats } = snapshot.players.find(p => p.id === snapshot.id)
  assert.equal(stats.total, 122)
  assert.equal(stats.stars, 4)
  assert.deepEqual(stats.recent.map(s => s.seconds), [1, 60, 61])
})

test('disconnect and restart free seats and preserve profiles and room codes, without chat', async t => {
  const w = await world(t)
  const token = randomUUID()
  const a = await w.client('A', token)
  const b = await w.client('B')
  const { code } = await a.enter()
  await b.enter(code)
  await a.send('place', chair)
  await a.send('study', study)
  w.advance(90)
  const left = b.wait('left')
  a.socket.close()
  await left
  assert.equal((await b.send('place', chair)).ok, true)
  await b.send('chat', { text: 'Hi' })
  const again = await w.client('A', token)
  const snapshot = await again.enter(code)
  assert.equal(snapshot.players.find(p => p.id === snapshot.id).stats.today, 90)
  await again.send('place', { ...chair, seat: 'cafe-2' })
  await again.send('study', study)
  w.advance(30)
  await w.restart()
  w.set('2025-03-09T10:00:00Z')
  const back = await w.client('A', token)
  const resumed = await back.enter(code)
  assert.equal(resumed.players.length, 1)
  assert.equal(resumed.players[0].stats.today, 0)
  assert.equal(resumed.players[0].stats.week, 120)
  assert.equal(resumed.players[0].stats.streak, 1)
  assert.deepEqual(resumed.messages, [])
  w.set('2025-03-11T10:00:00Z')
  assert.equal((await back.enter()).players[0].stats.streak, 0)
})

test('simultaneous requests reserve a seat once and a replacement connection ends the old timer', async t => {
  const w = await world(t)
  const keys = [randomUUID(), randomUUID()]
  const clients = await Promise.all(keys.map(key => w.client('Berry', key)))
  const { code } = await clients[0].enter()
  await clients[1].enter(code)
  const outcomes = await Promise.all(clients.map(c => c.send('place', chair)))
  assert.equal(outcomes.filter(r => r.ok).length, 1)
  const winner = outcomes.findIndex(r => r.ok)
  await clients[winner].send('study', study)
  w.advance(451)
  const replaced = clients[winner].wait('disconnect')
  const newSocket = await w.client('Berry', keys[winner])
  const snapshot = await newSocket.enter(code)
  await replaced
  assert.equal(snapshot.players.length, 2)
  assert.equal(snapshot.players.find(p => p.id === snapshot.id).stats.today, 451)
  assert.equal((await clients[1 - winner].send('place', chair)).ok, true)
})

test('reject malformed fields and room overflow without leaving the current room', async t => {
  const w = await world(t)
  const a = await w.client()
  assert.equal((await a.send('chat', { text: 'hello' })).ok, false)
  const { code } = await a.enter()
  assert.equal((await a.enter('000000')).ok, false)
  for (const [event, data] of [
    ['move', { ...chair, x: 125 }],
    ['place', { ...chair, seat: 'garden-9' }],
    ['place', { ...chair, seat: 'cafe-000' }],
    ['change', { mode: 'busy' }],
    ['change', { name: '\t' }],
    ['change', { look: { species: '<div>' } }],
    ['change', { goal: 'x'.repeat(81) }],
    ['change', { pose: 'x'.repeat(25) }],
    ['change', { joined: 'yesterday' }],
    ['emote', { kind: 'other' }],
    ['chat', { text: 'x'.repeat(501) }],
  ]) {
    assert.equal((await a.send(event, data)).ok, false)
  }
  assert.equal((await a.send('place', chair)).ok, true)
  for (let i = 0; i < 7; i++) {
    assert.equal((await (await w.client()).enter(code)).ok, true)
  }
  const ninth = await w.client()
  assert.equal((await ninth.enter(code)).ok, false)
  assert.equal((await ninth.enter()).ok, true)
})

test('HTTP serves built assets only, including query-string invitations', async t => {
  const w = await world(t)
  const html = '<h1>Test home</h1>'
  await writeFile(join(w.distDir, 'index.html'), html)
  assert.equal(await (await fetch(w.url + '/?room=ZZZ222')).text(), html)
  assert.equal((await fetch(w.url + '/index.html', { method: 'HEAD' })).status, 200)
  assert.equal((await fetch(w.url + '/index.html', { method: 'POST' })).status, 405)
  for (const path of ['/.data/study.sqlite', '/..%2f.data%2fstudy.sqlite', '/..%5c.data%5cstudy.sqlite', '/%ff']) {
    assert.equal((await fetch(w.url + path)).status, 404)
  }
})

test('shared focus caps partner credit, preserves passports, rolls days and grants a single plant plus kit',async t=>{
  const w=await world(t)
  w.set('2025-03-09T13:00:00Z')
  const ta=randomUUID(),tb=randomUUID()
  const a=await w.client('A',ta),b=await w.client('B',tb)
  const {code}=await a.enter()
  await b.enter(code)
  const initial=await a.send('goal',{minutes:180})
  const day=initial.goals.day
  await b.send('goal',{minutes:180})
  await a.send('place',chair)
  await b.send('place',{...chair,seat:'cafe-0'})
  assert.equal((await a.send('goal',{minutes:-1})).ok,false)
  assert.ok((await a.send('study',study)).ok)
  assert.ok((await b.send('study',study)).ok)
  w.advance(7200)
  await a.send('stop')
  w.advance(7200)
  await b.send('stop')
  const partial=(await a.enter(code)).garden
  assert.deepEqual(partial.goals.people.map(p=>p.elapsed),[7200,14400])
  assert.equal(partial.goals.complete,false)
  assert.equal(partial.items.length,3)
  w.advance(900)
  const replacement=await w.client('A',ta)
  const resumed=await replacement.enter(code)
  assert.equal(resumed.players.find(p=>p.id===resumed.id).stats.today,7200)
  await replacement.send('place',chair)
  await replacement.send('study',{...study,seconds:3600})
  const gift=b.wait('rewards')
  w.advance(3700)
  await Promise.all([replacement.send('stop'),b.send('goal',{minutes:180})])
  const won=await gift
  assert.equal(won.length,2)
  assert.equal(won[0].day,day)
  assert.equal((await b.send('goal',{minutes:1})).ok,false)
  assert.equal((await replacement.enter(code)).garden.goals.people[0].elapsed,10800)
  await w.restart()
  const c=await w.client('A',ta),d=await w.client('B',tb)
  const saved=(await c.enter(code)).garden
  assert.deepEqual(saved.items.slice(3),won)
  assert.equal(saved.goals.complete,true)
  assert.equal((await d.enter(code)).garden.items.length,5)
  w.advance(86400)
  assert.equal((await c.send('goal',{minutes:1,day})).ok,false)
  const fresh=(await c.send('goal',{minutes:120})).goals
  assert.equal(fresh.people[0].elapsed,0)
  assert.equal(fresh.people.length,1)
  assert.notEqual(fresh.day,day)
  assert.equal(fresh.complete,false)
})

test('two owners deliver, rotate, release, rescue, place, reconnect and see the same plot',async t=>{
  const w=await world(t),a=await w.client(),b=await w.client()
  const {code,id}=await a.enter()
  const second=await b.enter(code)
  const item='welcome-couch'
  const action=(client,op,more={})=>client.send('cargo',{id:item,op,...more})
  const position=(x,z=4)=>({x,z,yaw:0,zone:'plot',seat:null})
  await a.send('place',position(-1.6))
  await b.send('place',position(1.6))
  const delivered=await Promise.all([action(a,'deliver'),action(b,'deliver')])
  assert.equal(delivered.filter(r=>r.ok).length,1)
  assert.equal((await action(a,'grab',{side:-1})).item.grabs[-1],id)
  assert.equal((await action(b,'grab',{side:-1})).ok,false)
  assert.equal((await action(a,'place')).ok,false)
  assert.equal((await action(b,'grab',{side:1})).item.grabs[1],second.id)
  await action(a,'rotate',{delta:1})
  await a.send('move',position(-1.6,3))
  await b.send('move',position(1.6,3))
  await new Promise(r=>setTimeout(r,380))
  const carried=(await b.enter(code)).garden.items.find(i=>i.id===item)
  assert.ok(carried.yaw>.1&&carried.y>.3&&carried.z<3.5)
  assert.deepEqual((await action(a,'release')).item.grabs,{})
  await action(b,'reset')
  await action(a,'deliver')
  await action(a,'assist')
  await action(a,'grab',{side:-1})
  await a.send('move',position(-1.6,-1))
  await new Promise(r=>setTimeout(r,1200))
  const result=await action(a,'place',{snap:true})
  assert.ok(result.ok,result.error)
  assert.equal(result.item.placed,true)
  assert.equal(result.item.z,-1)
  assert.equal((await action(b,'place')).ok,false)
  assert.equal((await action(a,'deliver')).ok,true)
  await a.send('move',position(-1.6))
  await action(a,'grab',{side:-1})
  const left=b.wait('left')
  a.socket.close()
  await left
  assert.equal((await action(b,'assist')).ok,true)
  await b.send('move',position(1.6))
  await action(b,'grab',{side:1})
  await b.send('move',position(1.6,-1))
  await new Promise(r=>setTimeout(r,1200))
  const placed=await action(b,'place',{snap:true})
  assert.ok(placed.ok,placed.error)
  await w.restart()
  const c=await w.client(),d=await w.client()
  for(const client of [c,d]){
    const items=(await client.enter(code)).garden.items
    assert.deepEqual(items.filter(i=>i.placed),[placed.item])
  }
})


test('two sockets build, take the sofa through their new door, furnish the house and reopen it',async t=>{
  const w=await world(t)
  w.set('2026-04-05T12:00:00Z')
  const a=await w.client('A'),b=await w.client('B')
  const {code}=await a.enter()
  await b.enter(code)
  const kit=[]
  for(let day=0;day<2;day++){
    if(day)w.advance(86400)
    for(const [i,c] of [a,b].entries()){
      assert.ok((await c.send('goal',{minutes:1})).ok)
      assert.ok((await c.send('place',{...chair,seat:'cafe-'+i})).ok)
      assert.ok((await c.send('study',{...study,seconds:60})).ok)
    }
    const awarded=b.wait('rewards')
    w.advance(60)
    await Promise.all([a.send('stop'),b.send('stop')])
    kit.push((await awarded)[1])
  }
  assert.deepEqual(kit.map(i=>i.kind),['slab','gate'])
  let id
  const cargo=async(c,op,extra={})=>{
    const r=await c.send('cargo',{id,op,...extra})
    assert.ok(r.ok,op+': '+r.error)
    return r.item
  }
  const walk=(x,z,angle=0)=>Promise.all([a,b].map((c,i)=>c.send('move',{
    x:(2*i-1)*x*Math.cos(angle),z:z-(2*i-1)*x*Math.sin(angle),yaw:0})))
  const settle=ms=>new Promise(r=>setTimeout(r,ms))
  for(const [index,piece] of [...kit,{id:'welcome-couch'}].entries()){
    id=piece.id
    const radius=index===2?1.625:1.9
    for(const [i,c] of [a,b].entries()){
      assert.ok((await c.send('place',{zone:'plot',seat:null,x:(2*i-1)*radius,z:4,yaw:0})).ok)
    }
    await cargo(a,'deliver')
    await cargo(a,'grab',{side:-1})
    await cargo(b,'grab',{side:1})
    const stroll=async(from,to,angle=0)=>{
      const steps=Math.ceil(Math.abs(to-from)/.38)
      for(let j=1;j<=steps;j++){
        await walk(radius,from+(to-from)*j/steps,angle)
        await settle(100)
      }
      await settle(580)
    }
    if(index===2){
      // Stop at the arch, back up, then pivot the two endpoints together.
      await stroll(4,-2.5)
      const front=(await a.enter(code)).garden.items.find(i=>i.id===id)
      assert.ok(front.z> -1.95&&front.z< -1.6&&front.balance>.8)
      await stroll(-2.5,0)
      for(let step=1;step<=6;step++){
        await walk(radius,0,step*Math.PI/12)
        await settle(90)
      }
      await settle(450)
    }
    await stroll(index===2?0:4,index===1?-2.5:-4,index===2?Math.PI/2:0)
    const placed=await cargo(b,'place',{snap:true})
    assert.equal(placed.z,index===1?-2.5:-4)
    if(index===2)assert.equal(placed.yaw,Math.PI/2)
  }
  await w.restart()
  for(const c of [await w.client(),await w.client()]){
    const {items}= (await c.enter(code)).garden
    assert.equal(items.length,7)
    assert.deepEqual(items.filter(i=>i.placed).map(i=>i.kind).sort(),['couch','gate','slab'])
  }
})

test('weekly plans are owner-edited, shared only in the room and restored by passport',async t=>{
  const w=await world(t),key=randomUUID()
  const a=await w.client('Maple',key),b=await w.client('Coco'),outside=await w.client()
  const {id,code}=await a.enter()
  const partner=await b.enter(code)
  await outside.enter()
  const leaked=[]
  outside.socket.on('planChanged',value=>leaked.push(value))
  const week='2026-12-28',query={id,week}
  assert.deepEqual((await b.send('plan',query)).plan,{revision:0,tasks:[]})
  const change=b.wait('planChanged')
  const weekly=await a.send('plan',{...query,revision:0,op:'add',day:'',text:'Finish the mock exam'})
  assert.ok(weekly.ok,weekly.error)
  assert.deepEqual(await change,{id,week,revision:1})
  const task=weekly.plan.tasks[0].id
  const check={...query,revision:1,op:'check',task,done:true}
  assert.equal((await b.send('plan',check)).ok,false)
  assert.equal((await outside.send('plan',query)).ok,false)
  assert.equal((await outside.send('plan',check)).ok,false)
  assert.ok((await a.send('plan',check)).ok)
  assert.equal((await a.send('plan',{...check,done:false})).ok,false)
  const daily=await a.send('plan',{...query,revision:2,op:'add',day:'2027-01-01',text:'Practice mechanics'})
  assert.ok(daily.ok,daily.error)
  const second=daily.plan.tasks[1].id
  const edit=await a.send('plan',{...query,revision:3,op:'edit',task:second,text:'Review mechanics'})
  assert.deepEqual(edit.plan.tasks,[
    {id:task,day:'',text:'Finish the mock exam',done:true},
    {id:second,day:'2027-01-01',text:'Review mechanics',done:false}
  ])
  assert.deepEqual((await b.send('plan',query)).plan,edit.plan)
  assert.deepEqual((await b.send('plan',{id:partner.id,week})).plan.tasks,[])
  assert.deepEqual(leaked,[])
  await w.restart()
  const returning=await w.client('Maple',key)
  const me=await returning.enter(code)
  const restored={id:me.id,week}
  assert.deepEqual((await returning.send('plan',restored)).plan,edit.plan)
  const result=await returning.send('plan',{...restored,op:'remove',revision:4,task})
  assert.deepEqual(result.plan.tasks,[edit.plan.tasks[1]])
})

test('past and future task weeks stay distinct and reject invalid calendar dates',async t=>{
  const w=await world(t),a=await w.client()
  const {id}=await a.enter()
  const old='2024-02-26',future='2028-02-28'
  for(const [week,day] of [[old,'2024-02-29'],[future,'2028-03-05']]){
    const saved=await a.send('plan',{id,week,revision:0,op:'add',day,text:day})
    assert.ok(saved.ok,saved.error)
  }
  assert.equal((await a.send('plan',{id,week:'2028-02-29'})).ok,false)
  for(const [week,day] of [[old,'2024-02-30'],[future,'2028-03-06'],[old,'2024-02-25']]){
    assert.equal((await a.send('plan',{id,week,revision:1,op:'add',day,text:'Wrong date'})).ok,false)
  }
  for(const [week,day] of [[future,'2028-03-05'],[old,'2024-02-29']]){
    const {plan}=await a.send('plan',{id,week})
    assert.equal(plan.revision,1)
    assert.deepEqual(plan.tasks.map(t=>t.day),[day])
  }
})

test('typing relays only activity, and new romantic and playful emotes stay in the room',async t=>{
  const w=await world(t),a=await w.client(),b=await w.client(),c=await w.client()
  const {id,code}=await a.enter()
  const {id:target}=await b.enter(code)
  await c.enter()
  const leaked=[]
  c.socket.onAny(event=>{if(['typing','emote'].includes(event)) leaked.push(event)})
  a.socket.on('typing',()=>leaked.push('self'))
  for(const active of [true,false]){
    const peer=b.wait('typing')
    assert.ok((await a.send('typing',{id:target,active,text:'Unsent draft'})).ok)
    assert.deepEqual(await peer,{id,active})
  }
  assert.equal((await a.send('typing',{active:'yes'})).ok,false)
  for(const kind of ['kiss','snuggle','blush','highfive','spin','giggle']){
    const peer=b.wait('emote')
    assert.ok((await a.send('emote',{kind,target})).ok)
    assert.deepEqual(await peer,{id,kind,target})
  }
  assert.deepEqual((await b.enter(code)).messages,[])
  assert.deepEqual(leaked,[])
})
