import { randomBytes } from 'node:crypto'
import { createServer } from 'node:http'
import { setTimeout as wait } from 'node:timers/promises'
import { Server } from 'socket.io'
import { createTunnel } from './tunnel.mjs'

const id = () => randomBytes(24).toString('base64url')

// Only the browser on the host computer can start the sharing process.
// The tunnel has its own listener. A forwarded request never reaches this API.
function isHost(socket, port) {
  if (socket.data.guest || !/^(::1|(::ffff:)?127\.0\.0\.1)$/.test(socket.handshake.address)) return false
  const h = socket.handshake.headers
  if (h.forwarded || h['x-forwarded-for'] || h['cf-connecting-ip']) return false
  if (!['localhost:' + port, '127.0.0.1:' + port].includes(h.host)) return false
  return h.origin ? h.origin === 'http://' + h.host : h['sec-fetch-site'] === 'same-origin'
}

export function sharing({ http, serve, options, connect, store, binary, tunnelFactory = createTunnel }) {
  let owner, room, host, gateway, remote, tunnel, grace, latest
  let pending
  let status = { state: 'idle' }
  const invitations = new Map()
  function view(member) {
    if (!member || !isHost(member.socket, http.address()?.port)) return
    if (owner && owner !== member.profile) return { state: 'busy' }
    const partners = store.partners(member.profile)
    const links = []
    if (status.state === 'online') {
      for (const [key, ticket] of invitations) {
        links.push({
          slot: ticket.slot,
          name: partners.find(p => p.slot === ticket.slot)?.name || '',
          connected: !!ticket.socket?.connected,
          link: status.url + '/?room=' + ticket.code + '#invite=' + key,
        })
      }
    }
    return {
      state: status.state, message: status.message, partners, links,
      link: links.find(l => l.slot === latest)?.link,
    }
  }
  function update() {
    if (host?.socket.connected) host.socket.emit('cityState', view(host))
  }
  function stop(message) {
    const previousHost = host
    clearTimeout(grace)
    pending?.abort()
    host = owner = room = latest = null
    invitations.clear()
    const old = tunnel
    tunnel = null
    old?.stop()
    remote?.disconnectSockets(true)
    remote?.close()
    remote = gateway = null
    status = message ? { state: 'error', message } : { state: 'idle' }
    if (previousHost?.socket.connected) previousHost.socket.emit('cityState', view(previousHost))
  }
  // Registration can precede DNS propagation. Never hand out an address
  // until it can serve a fresh response from this exact local listener.
  async function reachable(url, nonce, signal) {
    if (url.startsWith('https://')) await wait(10_000, undefined, { signal })
    for (let n = 0; n < 6; n++) {
      try {
        const res = await fetch(url + '/ready/' + nonce, {
          signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
          cache: 'no-store', redirect: 'error',
        })
        if (res.ok && await res.text() === nonce) return true
      } catch {
        signal.throwIfAborted()
      }
      await wait(3600, undefined, { signal })
    }
    return false
  }
  function open() {
    status = { state: 'starting' }
    const nonce = id()
    const server = gateway = createServer((req,res) => {
      if (req.method === 'GET' && req.url === '/ready/' + nonce) {
        return res.writeHead(200, { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain' }).end(nonce)
      }
      return serve(req,res)
    })
    const guests = remote = new Server(server, options)
    guests.use((socket, next) => {
      const key = socket.handshake.auth?.invite
      const ticket = invitations.get(key)
      if (guests !== remote || !ticket || status.state !== 'online') return next(new Error('Invitation closed'))
      if (ticket.socket?.connected) return next(new Error('Invitation in use'))
      ticket.socket = socket
      socket.data.guest = ticket
      socket.on('disconnect', () => {
        if (ticket.socket === socket) ticket.socket = null
        update()
      })
      next()
    })
    guests.on('connection', connect)
    server.on('error', () => {
      if (server === gateway) stop('The invitation could not open. Please try again.')
    })
    server.listen(0, '127.0.0.1', () => {
      if (server !== gateway) return server.close()
      const current = tunnel = tunnelFactory({ binary, port: server.address().port, async onChange(next) {
        if (server !== gateway || tunnel !== current) return
        pending?.abort()
        if (next.state === 'error') return stop(next.message)
        if (next.state === 'online') {
          pending = new AbortController()
          const {signal} = pending
          const online = await reachable(next.url, nonce, signal).catch(() => false)
          if (signal.aborted || server !== gateway) return
          if (!online) return stop('The new address didn’t open. Check your connection and make a fresh link.')
        }
        status = next
        update()
      } })
      tunnel.start()
    })
  }
  function control(member, { action, slot }) {
    const city = view(member)
    const fail = error => ({ ok: false, error })
    if (!city || city.state === 'busy') return fail('Only the host can manage this invitation.')
    if (action === 'stop') stop()
    else if (action === 'start') {
      if (slot && !city.partners.some(p => p.slot === slot)) return fail('Choose a saved friend or a new guest.')
      if (!owner) {
        host = member
        owner = member.profile
        room = member.room.code
        open()
      }
      const tickets = [...invitations.values()]
      if (tickets.some(t => t.slot === slot)) latest = slot
      else {
        if (tickets.length >= 7) return fail('There are already seven invitations. End sharing to start over.')
        latest = slot || id()
        invitations.set(id(), { slot: latest, code: room, owner })
      }
    } else if (action !== 'status') return fail('Unknown invitation action.')
    return { city: view(member) }
  }
  function arrived(member) {
    if (member.profile === owner) {
      if (member.room.code !== room || !isHost(member.socket, http.address()?.port)) return stop()
      clearTimeout(grace)
      host = member
    }
    remember(member)
  }
  function remember(member) {
    const ticket = member.socket.data.guest
    if (!ticket) return
    const { name, look, joined, goal, pose } = member.player
    store.putPartner(ticket.owner, ticket.slot, { name, look, joined, goal, pose })
    update()
  }
  function left(member, switching) {
    if (member !== host) return
    if (switching) return stop()
    host = null
    grace = setTimeout(() => stop(), 90_000).unref()
  }
  return { view, control, arrived, left, remember, stop, hostId: () => host?.socket.id }
}
