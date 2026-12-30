import { createHash, randomInt } from 'node:crypto'
import { createReadStream, mkdirSync, existsSync } from 'node:fs'
import { stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { networkInterfaces } from 'node:os'
import { execFile } from 'node:child_process'
import { dirname, extname, join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { createGzip } from 'node:zlib'
import { Server } from 'socket.io'
import { sharing } from './distance.mjs'
import {joinGarden, focusSQL, object, fail, clean, appearance, profileFields, calendar, statistics, bucket,
  deadline, finishSession, broadcast, bindActions} from './engine.js'

const here = dirname(fileURLToPath(import.meta.url))
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
function localAddresses() {
  return Object.values(networkInterfaces()).flat()
    .filter(entry => !entry.internal && entry.family === 'IPv4')
    .map(entry => entry.address)
    .filter(ip => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip))
    .sort((a,b) => Number(b.startsWith('192.168.')) - Number(a.startsWith('192.168.')))
}
// Clear floor positions in src/cafe.js, arranged so arriving friends can see each other.
const arrivals = [[0, 1.25], [-1.4, 1.9], [2.02, 2.5], [3.7, 2.66],
  [0, 3.5], [-1.55, -0.24], [1.08, -2.37], [2.75, -2.53]]

function spawn(room) {
  const others = [...room.members.values()].map(m => m.player).filter(p => p.zone === 'cafe')
  let best = -1
  let point
  for (const [x, z] of arrivals) {
    const space = Math.min(...others.map(p => Math.hypot(p.x - x, p.z - z)))
    if (space > best) {
      point = { x, z, yaw: 0.43 }
      best = space
    }
    if (space > 1.3) break
  }
  return point
}

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.glb': 'model/gltf-binary',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
}

function serve(dist) {
  return async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'same-origin')
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(self)')
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return res.writeHead(405, { Allow: 'GET, HEAD' }).end()
    }
    try {
      const path = decodeURIComponent(req.url.split('?')[0])
      // Only serve the built client. Never fall back to the project root.
      if (!path.startsWith('/') || /[\\:\0]/.test(path) || path.split('/').some(p => p.startsWith('.'))) {
        return res.writeHead(404).end()
      }
      const file = join(dist, path === '/' ? 'index.html' : path)
      const info = await stat(file)
      if (!info.isFile()) return res.writeHead(404).end()
      const ext = extname(file)
      res.setHeader('Content-Type', mime[ext] ?? 'application/octet-stream')
      res.setHeader('Cache-Control', path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache')
      res.setHeader('Vary', 'Accept-Encoding')
      const gzip = info.size > 1024 && ['.js', '.css', '.svg', '.html', '.json'].includes(ext)
        && /\bgzip\b/.test(req.headers['accept-encoding'])
      if (gzip) res.setHeader('Content-Encoding', 'gzip')
      else res.setHeader('Content-Length', info.size)
      if (req.method === 'HEAD') return res.end()
      const input = createReadStream(file).on('error', () => res.destroy())
      if (gzip) input.pipe(createGzip()).on('error', () => res.destroy()).pipe(res)
      else input.pipe(res)
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found. Build the app with npm run build first.')
    }
  }
}

function storage(directory) {
  mkdirSync(directory, { recursive: true })
  const db = new DatabaseSync(join(directory, 'study.sqlite'))
  db.exec(`
    PRAGMA busy_timeout = 3000;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS extras (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS rooms (code TEXT PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS library_spots (code TEXT PRIMARY KEY, seat TEXT);
    CREATE TABLE IF NOT EXISTS partners (
      owner TEXT NOT NULL, slot TEXT PRIMARY KEY, info TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS by_owner ON partners(owner);
    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY, profile TEXT NOT NULL, subject TEXT NOT NULL,
      started INTEGER NOT NULL, ended INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS by_profile ON sessions (profile, started DESC);
    DELETE FROM sessions WHERE started = ended;
  `)
  const read=db.prepare('SELECT value FROM extras WHERE key=?')
  const write=db.prepare('INSERT OR REPLACE INTO extras(key,value) VALUES(?,?)')
  const focus=db.prepare(focusSQL)
  const exists = db.prepare('SELECT 1 FROM rooms WHERE code = ?')
  const savedSpot = db.prepare('SELECT seat FROM library_spots WHERE code = ?')
  const saveSpot = db.prepare('INSERT OR REPLACE INTO library_spots(code,seat) VALUES(?,?)')
  const partnerList = db.prepare('SELECT slot, info FROM partners WHERE owner = ? ORDER BY rowid DESC')
  const partnerInfo = db.prepare('SELECT info FROM partners WHERE owner = ? AND slot = ?')
  const savePartner = db.prepare('INSERT OR REPLACE INTO partners(owner, slot, info) VALUES (?, ?, ?)')
  const create = db.prepare('INSERT OR IGNORE INTO rooms (code) VALUES (?)')
  const begin = db.prepare('INSERT INTO sessions(profile, subject, started, ended) VALUES (?, ?, ?, ?)')
  const checkpoint = db.prepare('UPDATE sessions SET ended = ? WHERE id = ?')
  const discard = db.prepare('DELETE FROM sessions WHERE id = ?')
  const history = db.prepare(`
    SELECT subject, started, ended FROM sessions WHERE profile = ? AND id != ? ORDER BY started DESC
  `)

  function stats(member, now) {
    return statistics(member, now, history.iterate(member.profile, member.active ?? 0))
  }

  return {
    read:key=>JSON.parse(read.get(key)?.value??'null'),
    write:(key,value)=>write.run(key,JSON.stringify(value)),
    focus:(profile,start,end,skip)=>focus.get(end,start,profile,skip,start,end).ms,
    createRoom() {
      for (;;) {
        const code = Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join('')
        if (create.run(code).changes) return code
      }
    },
    hasRoom: code => !!exists.get(code),
    spot: code => savedSpot.get(code)?.seat ?? null,
    saveSpot: (code, seat) => saveSpot.run(code, seat),
    partners: owner => partnerList.all(owner).map(p => ({ slot: p.slot, name: JSON.parse(p.info).name })),
    partner: ({ owner, slot }) => JSON.parse(partnerInfo.get(owner, slot)?.info ?? 'null'),
    putPartner: (owner, slot, details) => savePartner.run(owner, slot, JSON.stringify(details)),
    begin: (profile, subject, now) => begin.run(profile, subject, now, now).lastInsertRowid,
    save: (member, now) => checkpoint.run(Math.max(member.player.study.startedAt, now), member.active),
    discard: id => discard.run(id),
    stats,
    close: () => db.close(),
  }
}

export function createStudyServer({
  dataDir = process.env.STUDY_DATA_DIR || join(here, '.data'),
  distDir = join(here, 'dist'),
  now = Date.now,
  tunnelFactory,
} = {}) {
  const store = storage(dataDir)
  const http = createServer(serve(distDir))
  const options = {
    serveClient: false,
    maxHttpBufferSize: 64 * 1024,
    allowRequest: (req, done) => done(null, req.headers['sec-fetch-site'] !== 'cross-site'),
  }
  const io = new Server(http, options)
  const bundled = join(here, '.runtime', 'cloudflared.exe')
  const city = sharing({
    http, options, serve: serve(distDir), store, connect, tunnelFactory,
    binary: process.env.CLOUDFLARED_PATH || (existsSync(bundled) && process.platform === 'win32' ? bundled : 'cloudflared'),
  })
  const rooms = new Map()
  const profiles = new Map()
  const addresses = new Map()

  const endStudy = (member,time=now()) => finishSession(member, time, store)

  function leave(member, switching = false) {
    if (!member) return
    const { socket, room, profile } = member
    city.left(member, switching)
    endStudy(member)
    room.garden.release(member)
    socket.leave(room.code)
    profiles.delete(profile)
    room.members.delete(socket.id)
    if (!room.members.size){room.garden.halt();rooms.delete(room.code)}
    else {
      broadcast(room, 'left', { id: socket.id })
      room.garden.refresh(true)
    }
  }

  io.on('connection', connect)
  function connect(socket) {
    let member = null
    const guest = socket.data.guest
    const publish = () => {
      broadcast(member.room, 'player', member.player)
      return { player: member.player }
    }
    function on(event, handle, burst = 10, perSecond = 4) {
      const take = bucket(burst, perSecond)
      socket.on(event, (data, ack) => {
        const reply = typeof ack === 'function' ? ack : () => {}
        if (!take()) return reply(fail('Please slow down and try again.'))
        if (!object(data)) return reply(fail('Invalid request.'))
        if (!member && event !== 'enter') return reply(fail('Join a room first.'))
        try {
          reply({ ok: true, ...handle(data) })
        } catch (error) {
          console.error('Could not process', event, error)
          reply(fail('Could not save your change. Please try again.'))
        }
      })
    }

    on('enter', data => {
      if (guest) {
        if (data.code && data.code !== guest.code) return fail('This link is for one room only.')
        data = { ...data, code: guest.code, ...store.partner(guest) }
      }
      let { code = '', name, look = {}, token, tz = 'UTC' } = data
      const address = socket.handshake.address
      if (!addresses.has(address)) addresses.set(address, bucket(60, 1))
      if (!addresses.get(address)()) return fail('Too many room requests. Try again shortly.')
      if (typeof token !== 'string' || token.length < 16 || token.length > 128) return fail('Invalid profile key.')
      if (typeof code !== 'string') return fail('Invalid room code.')
      code = code.trim().toUpperCase()
      if (code && (!/^[A-Z2-9]{6}$/.test(code) || !store.hasRoom(code))) return fail('Room not found. Check the code and try again.')
      name = clean(name, 24)
      look = appearance(look)
      if (!name || !look) return fail('Choose a name of 1–24 characters and a valid outfit.')
      const fields = profileFields(data)
      if (!fields) return fail('Invalid goal, pose or join date.')
      let dates
      tz=clean(tz,80)||'UTC'
      try { dates=calendar(tz) } catch { tz='UTC';dates=calendar(tz) }

      const profile = guest ? 'guest:' + guest.slot : createHash('sha256').update(token).digest('hex')
      const previous = profiles.get(profile)
      const current = rooms.get(code)
      if (current && current.members.size >= 8 && previous?.room !== current) return fail('This room has 8 friends already.')
      const snapshot = room => ({
        garden:room.garden.snapshot(),
        code: room.code, id: socket.id, now: now(), messages: room.messages, spot: room.spot,
        ...(guest ? { hostId: city.hostId() } : { city: city.view(member) }),
        // Offer a Wi-Fi invite only to the local host, never to remote visitors.
        ...( !guest && /^(::1|(::ffff:)?127\.0\.0\.1)$/.test(address)
          && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(socket.handshake.headers.host)
          && http.address().address === '0.0.0.0' ? { lan: localAddresses() } : {}),
        players: [...room.members.values()].map(m => m.player),
      })
      if (previous === member && member?.room.code === code) return snapshot(member.room)
      if (previous && previous !== member) previous.socket.disconnect(true)
      leave(member, true)
      member = null
      if (!code) code = store.createRoom()
      const room = rooms.get(code) ?? { code, members: new Map(), messages: [], spot: store.spot(code) }
      const player = {
        id: socket.id, name, look, zone: 'cafe', ...spawn(room), seat: null,
        mode: 'open', voice: false, study: null, goal: '', pose: '', joined: now(), ...fields,
      }
      member = { profile, room, player, socket, calendar: dates, tz, active: null }
      player.stats = store.stats(member, now())
      room.members.set(socket.id, member)
      joinGarden(member,store,now).refresh(true)
      rooms.set(code, room)
      profiles.set(profile, member)
      socket.join(code)
      city.arrived(member)
      publish()
      return snapshot(room)
    }, 5, 0.5)

    on('city', data => city.control(member, data), 5, 1)

    bindActions(on, () => member, { publish, endStudy, store, remember: city.remember, now })

    socket.on('disconnect', () => leave(member))
  }

  // Checkpoint active sessions so an unexpected shutdown only loses the tail.
  let nextSave = now() + 30_000
  const timer = setInterval(() => {
    const time = now()
    const checkpoint = time >= nextSave
    if (checkpoint) nextSave = time + 30_000
    for(const room of rooms.values())room.garden.refresh()
    for (const member of profiles.values()) {
      if (time >= deadline(member.player)) {
        endStudy(member, time)
        broadcast(member.room, 'player', member.player)
        continue
      }
      if (!checkpoint) continue
      if (member.active) store.save(member, time)
      if (member.date !== member.calendar.day(time)) {
        member.player.stats = store.stats(member, time)
        broadcast(member.room, 'player', member.player)
      }
    }
  }, 1000).unref()
  const clearLimits = setInterval(() => addresses.clear(), 300_000).unref()
  return {
    http,
    close() {
      city.stop()
      clearInterval(timer)
      clearInterval(clearLimits)
      return new Promise(resolve => io.close(() => {
        store.close()
        resolve()
      }))
    },
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const app = createStudyServer()
  const port = Number(process.env.PORT || 3001)
  const host = process.env.HOST || '0.0.0.0'
  app.http.listen(port, host, () => {
    console.log(`Study Together listening on http://${host === '0.0.0.0' ? 'localhost' : host}:${app.http.address().port}`)
    if (host === '0.0.0.0') for (const ip of localAddresses()) {
      console.log(`On your Wi-Fi open http://${ip}:${app.http.address().port}`)
    }
    if (process.platform === 'win32' && process.env.STUDY_OPEN_BROWSER === '1') {
      execFile('explorer.exe', [`http://localhost:${app.http.address().port}`], { windowsHide: true })
    }
  })
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => app.close())
}
