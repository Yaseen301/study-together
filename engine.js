import { allZones as zones, validLocation, librarySpot } from './library.js'

import {updateLearning,initialLearning} from './learning.js'
import {sharedGarden} from './together.js'

export function joinGarden(m,store,now){
  m.player.learning=store.read('learning:'+m.profile)??initialLearning()
  return m.room.garden??=sharedGarden(m.room,store,now,calendar,broadcast)
}
export const focusSQL=`SELECT COALESCE(SUM(MIN(ended,?)-MAX(started,?)),0) AS ms
  FROM sessions WHERE profile=? AND id!=? AND ended>? AND started<? AND ended-started>=1000`

// The local Node server and the optional Cloudflare room share the same
// study clock, profile validation, calendar boundaries and room events.
const dayMs = 86_400_000
const emotions = ['heart', 'hug', 'wave', 'cheer', 'dance', 'sleep',
  'kiss', 'snuggle', 'blush', 'highfive', 'spin', 'giggle']
const styles = ['species', 'hat', 'glasses', 'scarf', 'outfit', 'hatColor', 'outfitColor', 'scarfColor', 'furColor']

// Compare local calendar dates as integer day numbers. Never assume a local
// midnight is exactly 24 hours after the previous one (including DST changes).
export function calendar(tz) {
  const formatter = new Intl.DateTimeFormat('sv-SE', {
    year: 'numeric', month: '2-digit', day: '2-digit', timeZone: tz,
  })
  const day = ms => Date.parse(formatter.format(ms) + 'T00:00:00Z') / dayMs
  function midnight(date) {
    let lo = (date - 1) * dayMs
    let hi = (date + 1) * dayMs
    while (lo + 1 < hi) {
      const mid = Math.floor((lo + hi) / 2)
      if (day(mid) < date) lo = mid
      else hi = mid
    }
    return hi
  }
  return { day, midnight }
}

export function statistics(member, now, rows) {
  const { day, midnight } = member.calendar
  const today = day(now)
  const monday = today - (today + 3) % 7
  const byDay = new Map()
  const recent = []
  let total = 0
  let stars = 0
  for (const { subject, started, ended } of rows) {
    const seconds = Math.floor((ended - started) / 1000)
    if (seconds < 1) continue
    total += seconds
    stars += Math.ceil(seconds / 60)
    if (recent.length < 30) recent.push({ subject, seconds, at: started })
    const lastDay = day(ended - 1)
    let cursor = started
    while (cursor < ended) {
      const date = day(cursor)
      const until = date === lastDay ? ended : midnight(date + 1)
      byDay.set(date, (byDay.get(date) ?? 0) + until - cursor)
      cursor = until
    }
  }
  const elapsed = date => Math.floor((byDay.get(date) ?? 0) / 1000)
  const days = Array.from({ length: 7 }, (_, i) => elapsed(monday + i))
  let streak = 0
  let cursor = elapsed(today) ? today : today - 1
  while (elapsed(cursor--) > 0) streak++
  member.date = today
  return {
    total, stars, today: elapsed(today), week: days.reduce((a, b) => a + b, 0), days, streak, recent,
    localDate: new Date(today * dayMs).toISOString().slice(0,10),
    todayStart: midnight(today), weekStart: midnight(monday),
  }
}

export const object = val => !!val && typeof val === 'object' && !Array.isArray(val)
export const fail = error => ({ ok: false, error })
export function clean(value, limit) {
  if (typeof value !== 'string') return ''
  const text = value.replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ').trim()
  return [...text].length <= limit ? text : ''
}

export function appearance(value) {
  if (!object(value)) return null
  const look = {}
  for (const key of styles) {
    if (value[key] === undefined) continue
    if (typeof value[key] !== 'string' || !/^[\w-]{1,40}$/.test(value[key])) return null
    if (key.endsWith('Color') && !/^(?:[0-9a-f]{6}|none)$/i.test(value[key])) return null
    look[key] = value[key]
  }
  return look
}

export function profileFields(data) {
  const fields = {}
  if ('goal' in data) {
    if (typeof data.goal !== 'string' || [...data.goal.trim()].length > 80) return null
    fields.goal = clean(data.goal, 80)
  }
  if ('pose' in data) {
    if (typeof data.pose !== 'string' || !/^[\w-]{0,24}$/.test(data.pose)) return null
    fields.pose = data.pose
  }
  if ('joined' in data) {
    if (!Number.isSafeInteger(data.joined) || data.joined < 0 || data.joined > 8.64e15) return null
    fields.joined = data.joined
  }
  return fields
}

function position({ x, z, yaw }, zone, seat) {
  if (!validLocation(zone, { x, z, yaw }, seat)) return null
  return { x, z, yaw }
}

export function bucket(burst, rate) {
  let tokens = burst
  let last = performance.now()
  return () => {
    const now = performance.now()
    tokens = Math.min(burst, tokens + (now - last) * rate / 1000)
    last = now
    if (tokens < 1) return false
    tokens--
    return true
  }
}

export function deadline({ study }) {
  return study?.seconds ? study.startedAt + study.seconds * 1000 : Infinity
}

export function finishSession(member, time, store) {
  if (!member.active) return
  // A late timer tick, disconnect or stop cannot add time past the deadline.
  const ended = Math.min(time, deadline(member.player))
  if (ended - member.player.study.startedAt < 1000) store.discard(member.active)
  else store.save(member, ended)
  member.active = null
  member.player.study = null
  member.player.stats = store.stats(member, time)
  member.room.garden?.refresh(true)
}

// Local and invited sockets use separate listeners but share the room.
export function broadcast(room, event, value, except) {
  for (const { socket } of room.members.values()) if (socket !== except) socket.emit(event, value)
}

// Use civil dates, even when the two passports are in different time zones.
function civilDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN
  const time = Date.parse(value + 'T00:00:00Z')
  return Number.isFinite(time) && new Date(time).toISOString().slice(0,10) === value ? time : NaN
}

// Both stores execute this read/modify/write synchronously. A revision also
// serves as a unique task ID, so late requests cannot edit a replacement row.
function weeklyPlan(member, store, {id, week, op, revision, task, day, text, done}) {
  const owner = member.room.members.get(id)
  if (!owner) return fail('That friend has left the room.')
  const start = civilDate(week)
  if (new Date(start).getUTCDay() !== 1) return fail('Choose a week starting on Monday.')
  if (op !== undefined && owner !== member) return fail('Only the owner can edit this list.')
  const key = 'plan:' + owner.profile + ':' + week
  const plan = store.read(key) ?? {revision:0, tasks:[]}
  if (op === undefined) return {plan}
  if (revision !== plan.revision) return fail('Your list changed. Please check it and try again.')
  const title = clean(text, 140)
  if ((op === 'add' || op === 'edit') && !title) return fail('Use 1 to 140 characters per task.')
  if (op === 'add') {
    const date = civilDate(day)
    if (day !== '' && !(date >= start && date < start + 7 * dayMs)) return fail('Choose a day in this week.')
    if (plan.tasks.length >= 80) return fail('This week already has 80 tasks.')
    plan.tasks.push({id:revision + 1, day, text:title, done:false})
  } else {
    const item = plan.tasks.find(row => row.id === task)
    if (!item) return fail('This task is no longer on the list.')
    if (op === 'edit') item.text = title
    else if (op === 'check' && typeof done === 'boolean') item.done = done
    else if (op === 'remove') plan.tasks.splice(plan.tasks.indexOf(item), 1)
    else return fail('Unknown task change.')
  }
  plan.revision++
  store.write(key, plan)
  broadcast(member.room, 'planChanged', {id, week, revision:plan.revision}, member.socket)
  return {plan}
}

export function bindActions(on, current, {publish, endStudy, store, remember, now}) {
  on('plan', data => weeklyPlan(current(), store, data), 24, 10)
  on('typing', ({ active }) => {
    if (typeof active !== 'boolean') return fail('Invalid typing state.')
    const member = current()
    broadcast(member.room, 'typing', { id:member.player.id, active }, member.socket)
  }, 12, 5)
  on('learning',data=>{
    const member=current()
    const result=updateLearning(member.player.learning,data)
    if(!result.learning)return result
    store.write('learning:'+member.profile,result.learning)
    member.player.learning=result.learning
    return publish()
  },22,8)
  on('goal',data=>current().room.garden.goal(current(),data))
  on('cargo',data=>current().room.garden.cargo(current(),data),20,10)

  on('move', data => {
    const member = current()
    const { player, room } = member
    const next = position(data, player.zone)
    if (!next || player.seat) return fail('Stand up before moving to a valid position.')
    Object.assign(player, next)
    if(player.zone==='plot')room.garden.move(member)
    broadcast(room, 'move', { id: player.id, ...next }, member.socket)
  }, 50, 40)

  on('change', data => {
    const member = current()
    const next = profileFields(data)
    if (!next) return fail('Invalid goal, pose or join date.')
    if ('name' in data && !(next.name = clean(data.name, 24))) return fail('Use a name of 1–24 characters.')
    if ('mode' in data) {
      if (!['open', 'focus', 'dnd'].includes(data.mode)) return fail('Unknown focus mode.')
      next.mode = data.mode
    }
    if ('voice' in data) {
      if (typeof data.voice !== 'boolean') return fail('Invalid voice setting.')
      if (data.voice && member.player.zone === 'auc2') return fail('Voice is off on the silent floor.')
      next.voice = data.voice
    }
    if ((next.mode??member.player.mode)==='dnd') next.voice=false
    if('muted' in data){
      if(typeof data.muted!=='boolean')return fail('Invalid mute setting.')
      next.muted=data.muted
    }
    if(!(next.voice??member.player.voice))next.muted=false
    if ('look' in data) {
      const look = appearance(data.look)
      if (!look) return fail('Invalid outfit.')
      next.look = { ...member.player.look, ...look }
    }
    Object.assign(member.player, next)
    if(next.name)member.room.garden.refresh(true)
    if (['look','goal','joined','pose','name'].some(k => k in next)) remember(member)
    return publish()
  })

  on('place', data => {
    const member = current()
    const { player, room } = member
    const { zone, seat } = data
    const next = position(data, zone, seat)
    if (!next || !zones.includes(zone)) return fail('Choose a valid place.')
    if (seat !== null) {
      if (typeof seat !== 'string' || !seat.startsWith(zone + '-') || !/^(0|[1-9]\d?)$/.test(seat.slice(zone.length + 1))) return fail('Unknown seat.')
      for (const other of room.members.values()) {
        if (other !== member && other.player.seat === seat) return fail('Someone is already sitting there.')
      }
    }
    if (seat !== player.seat) endStudy(member)
    if(player.zone==='plot')room.garden.release(member)
    Object.assign(player, next, { zone, seat })
    if (zone === 'auc2') player.voice = player.muted = false
    return publish()
  })

  on('spot', ({ seat, from }) => {
    const { room, player } = current()
    if (from !== room.spot) return fail('Your partner just changed the saved spot. Reopen the guide to see it.')
    const next = librarySpot(seat)
    if (seat !== null && (!next || seat !== player.seat)) return fail('Sit at a library table before saving it.')
    const spot = next?.id ?? null
    store.saveSpot(room.code, spot)
    room.spot = spot
    broadcast(room, 'spot', { spot })
    return { spot }
  }, 4, 1)

  on('study', ({ subject, tool, seconds = 0 }) => {
    const member = current()
    if (!member.player.seat) return fail('Choose a seat first.')
    if (member.active) return fail('Already studying.')
    if (!Number.isInteger(seconds) || seconds < 0 || seconds > 14400) return fail('Choose a timer up to 4 hours or use the stopwatch.')
    subject = clean(subject, 80)
    if (!subject || !['laptop', 'notebook'].includes(tool)) return fail('Choose a subject and a study tool.')
    const startedAt = now()
    member.active = store.begin(member.profile, subject, startedAt)
    member.player.study = { subject, tool, startedAt, seconds }
    member.room.garden.refresh(true)
    return publish()
  })

  on('stop', () => {
    const member = current()
    endStudy(member)
    return publish()
  })

  on('chat', ({ text }) => {
    const member = current()
    text = clean(text, 500)
    if (!text) return fail('Write a message of 1–500 characters.')
    const { room, player } = member
    const message = { id: player.id, name: player.name, text, at: now() }
    room.messages.push(message)
    if (room.messages.length > 50) room.messages.shift()
    broadcast(room, 'chat', message)
  })

  on('emote', ({ kind, target }) => {
    const member = current()
    if (!emotions.includes(kind)) return fail('Unknown emote.')
    if (target != null && !member.room.members.has(target)) return fail('That friend has left.')
    broadcast(member.room, 'emote', { id: member.socket.id, kind, target })
  })

  on('signal', ({ to, data }) => {
    const member = current()
    const peer = member.room.members.get(to)
    if (!peer || peer === member || !object(data)) return fail('Invalid voice peer.')
    if([member.player,peer.player].some(p=>!p.voice||p.mode==='dnd'||p.zone==='auc2'))return fail('Both friends need to join voice.')
    peer.socket.emit('signal', { from: member.socket.id, data })
  }, 100, 50)
}
