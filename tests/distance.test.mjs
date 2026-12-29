import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { on, once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { io } from 'socket.io-client'
import { createStudyServer } from '../server.mjs'

// Exercise the real gateway and sockets. Replace only the outbound tunnel.
function loopbackTunnel({ port, onChange }) {
  let state = { state: 'idle' }
  function publish(next) {
    state = next
    onChange(next)
    return next
  }
  return {
    start: () => publish({ state: 'online', url: 'http://127.0.0.1:' + port }),
    stop: () => state.state === 'idle' ? state : publish({ state: 'idle' }),
    status: () => state,
  }
}

async function setup(t) {
  const dataDir = await mkdtemp(join(tmpdir(), 'study-distance-'))
  let clock = Date.parse('2026-01-02T12:00:00Z')
  const server = createStudyServer({ dataDir, tunnelFactory: loopbackTunnel, now: () => clock })
  const sockets = []
  t.after(async () => {
    for (const socket of sockets) socket.close()
    await server.close()
    await rm(dataDir, { recursive: true, force: true })
  })
  server.http.listen(0, '127.0.0.1')
  await once(server.http, 'listening')
  const local = 'http://127.0.0.1:' + server.http.address().port

  async function connect({ origin = local, invite } = {}, headers = { Origin: origin }) {
    const socket = io(origin, {
      auth: { invite }, extraHeaders: headers, transports: ['websocket'],
      forceNew: true, reconnection: false, timeout: 3000, autoConnect: false,
    })
    sockets.push(socket)
    await new Promise((resolve, reject) => {
      socket.once('connect', resolve).once('connect_error', reject).connect()
    })
    const token = randomUUID()
    const send = (event, data) => socket.timeout(3000).emitWithAck(event, data)
    return {
      socket, send, token,
      wait: event => once(socket, event, { signal: AbortSignal.timeout(3000) }).then(([payload]) => payload),
      enter: (code, name = 'Peach') => send('enter', { code, name, token, tz: 'UTC', look: { species: 'pink' } }),
      city: (action, slot) => send('city', { action, slot }),
    }
  }

  const host = await connect()
  const room = await host.enter(undefined, 'Clover')
  assert.equal(room.ok, true)
  assert.equal(room.city.state, 'idle')
  assert.deepEqual(room.city.partners, [])

  function parseInvite(city) {
    const link = new URL(city.link)
    assert.equal(link.hostname, '127.0.0.1')
    assert.equal(link.searchParams.get('room'), room.code)
    assert.equal(link.searchParams.has('invite'), false)
    const invite = new URLSearchParams(link.hash.slice(1)).get('invite')
    assert.ok(invite)
    return { origin: link.origin, invite }
  }

  async function start(slot) {
    // Registration can arrive before the acknowledgement, even synchronously.
    const updates = on(host.socket, 'cityState', { signal: AbortSignal.timeout(3000) })
    try {
      const ack = await host.city('start', slot)
      assert.equal(ack.ok, true, ack.error)
      if (ack.city.state === 'online') return parseInvite(ack.city)
      assert.equal(ack.city.state, 'starting')
      for await (const [city] of updates) {
        if (city.state === 'online') return parseInvite(city)
      }
    } finally {
      await updates.return()
    }
  }
  return { host, room, connect, start, advance: seconds => { clock += seconds * 1000 } }
}

test('only the local host manages sharing and an invite opens just its room', async t => {
  const { host, room, connect, start } = await setup(t)
  const visitor = await connect({}, {})
  const other = await visitor.enter()
  assert.equal(other.ok, true)
  assert.equal(other.city, undefined)
  assert.equal((await visitor.city('start')).ok, false)

  const link = await start()
  await assert.rejects(connect({ origin: link.origin }), /Invitation closed/)
  await assert.rejects(connect({ ...link, invite: randomUUID() }), /Invitation closed/)
  const guest = await connect(link)
  assert.equal((await guest.enter(other.code)).ok, false)
  const joined = await guest.enter() // A visitor never needs to type a room code.
  assert.equal(joined.ok, true)
  assert.equal(joined.code, room.code)
  assert.equal(joined.hostId, room.id)
  assert.equal(joined.city, undefined)
  assert.equal(JSON.stringify(joined).includes(link.invite), false)
  for (const action of ['status', 'start', 'stop']) {
    assert.equal((await guest.city(action)).ok, false)
  }
  assert.equal((await host.city('status')).city.state, 'online')
})

test('host and invited partner see one another, move, chat and exchange a hug', async t => {
  const { host, room, connect, start } = await setup(t)
  const guest = await connect(await start())
  const arrival = host.wait('player')
  const joined = await guest.enter(room.code)
  assert.equal(joined.ok, true)
  assert.equal((await arrival).id, joined.id)
  assert.deepEqual(joined.players.map(p => p.name).sort(), ['Clover', 'Peach'])
  for (const [sender, receiver] of [[host, guest], [guest, host]]) {
    const move = { x: sender === host ? 1 : -1, z: 2, yaw: 0.3 }
    const step = receiver.wait('move')
    assert.equal((await sender.send('move', move)).ok, true)
    assert.deepEqual(await step, { id: sender.socket.id, ...move })
    const text = sender === host ? 'Ready?' : 'Let’s study!'
    const chat = receiver.wait('chat')
    assert.equal((await sender.send('chat', { text })).ok, true)
    const message = await chat
    assert.equal(message.id, sender.socket.id)
    assert.equal(message.text, text)
  }
  const hug = host.wait('emote')
  await guest.send('emote', { kind: 'hug', target: room.id })
  assert.deepEqual(await hug, { id: joined.id, kind: 'hug', target: room.id })
})

test('stopping revokes the link and a saved partner keeps their profile and study history', async t => {
  const { host, room, connect, start, advance } = await setup(t)
  const original = await start()
  const guest = await connect(original)
  assert.equal((await guest.enter(room.code)).ok, true)
  const changes = { name: 'Lily', goal: 'Read a chapter', look: { species: 'pink', hat: 'bow' } }
  assert.equal((await guest.send('change', changes)).ok, true)
  const { partners } = (await host.city('status')).city
  assert.equal(partners.length, 1)
  const [{ name, slot }] = partners
  assert.equal(name, changes.name)
  assert.ok(typeof slot === 'string' && slot.length > 0)
  const seat = { x: 1, z: -2, yaw: 1.5, zone: 'cafe', seat: 'cafe-1' }
  assert.equal((await guest.send('place', seat)).ok, true)
  const study = { subject: 'Biology', tool: 'notebook' }
  const observed = []
  host.socket.on('player', player => observed.push(player))
  assert.equal((await guest.send('study', study)).ok, true)
  advance(95)
  const left = guest.wait('disconnect')
  assert.equal((await host.city('stop')).ok, true)
  await left
  assert.ok(observed.some(p => p.id !== room.id && p.study?.subject === study.subject))
  assert.equal((await host.city('status')).city.state, 'idle')
  assert.ok(host.socket.connected)

  const next = await start(slot)
  assert.notEqual(next.invite, original.invite)
  await assert.rejects(connect({ ...next, invite: original.invite }), /Invitation closed/)
  const returning = await connect(next)
  const resumed = await returning.enter(room.code, 'Default')
  assert.equal(resumed.ok, true)
  const partner = resumed.players.find(p => p.id === resumed.id)
  assert.equal(partner.name, changes.name)
  assert.equal(partner.goal, changes.goal)
  assert.deepEqual(partner.look, changes.look)
  assert.equal(partner.stats.today, 95)
  assert.equal(partner.stats.recent[0].subject, study.subject)
})

test('additional partners get distinct links and fresh profiles, and stop disconnects everyone', async t => {
  const { host, room, connect, start, advance } = await setup(t)
  const link = await start()
  const first = await connect(link)
  assert.equal((await first.enter(room.code, 'Lily')).ok, true)
  await assert.rejects(connect(link), /Invitation in use/)
  const seat = { x: 1, z: -2, yaw: 1.5, zone: 'cafe', seat: 'cafe-1' }
  assert.equal((await first.send('place', seat)).ok, true)
  assert.equal((await first.send('study', { subject: 'Math', tool: 'laptop' })).ok, true)
  advance(60)
  assert.equal((await first.send('stop', {})).player.stats.today, 60)

  const second = await start()
  assert.notEqual(second.invite, link.invite)
  const fresh = await connect(second)
  const joined = await fresh.enter(room.code, 'Mint')
  assert.equal(joined.ok, true)
  assert.equal(joined.players.length, 3)
  const newcomer = joined.players.find(p => p.id === joined.id)
  assert.equal(newcomer.name, 'Mint')
  assert.equal(newcomer.stats.total, 0)
  assert.deepEqual(newcomer.stats.recent, [])
  const chat = first.wait('chat')
  await fresh.send('chat', { text: 'Hello Lily!' })
  assert.equal((await chat).text, 'Hello Lily!')
  const visitorsLeft = Promise.all([first.wait('disconnect'), fresh.wait('disconnect')])
  assert.equal((await host.city('stop')).ok, true)
  await visitorsLeft

  // Even the same browser starts fresh when the host chooses a new partner.
  const again = await connect(await start())
  const other = await again.send('enter', { code: room.code, name: 'Fern', token: first.token })
  assert.equal(other.ok, true)
  const fern = other.players.find(p => p.id === other.id)
  assert.equal(fern.name, 'Fern')
  assert.equal(fern.stats.total, 0)
})

test('refreshing the host page keeps the invitation, changing rooms closes it', async t => {
  const { host, room, connect, start } = await setup(t)
  const link = await start()
  const guest = await connect(link)
  assert.equal((await guest.enter(room.code)).ok, true)
  const hostLeft = guest.wait('left')
  host.socket.close()
  assert.equal((await hostLeft).id, room.id)
  const reloaded = await connect()
  const user = { token: host.token, name: 'Clover' }
  const back = await reloaded.send('enter', { ...user, code: room.code })
  assert.equal(back.ok, true)
  assert.equal(back.city.state, 'online')
  assert.equal(back.players.length, 2)
  assert.equal(new URL(back.city.link).hash, '#invite=' + link.invite)
  const disconnected = guest.wait('disconnect')
  const other = await reloaded.send('enter', user)
  assert.equal(other.ok, true)
  assert.notEqual(other.code, room.code)
  assert.equal(other.city.state, 'idle')
  await disconnected
})
