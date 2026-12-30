import { DurableObject } from 'cloudflare:workers'
import {
  joinGarden, focusSQL, object, clean, fail, appearance, profileFields, bucket, calendar, statistics,
  bindActions, broadcast, finishSession, deadline,
} from '../engine.js'

const version = 'study-v1'
const roomKey = /^[A-Za-z0-9_-]{43}$/
const denied = () => new Response('Use your full private invitation.', {status:403, headers:{'Cache-Control':'no-store'}})
const digest = async text => {
  const bytes = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))
  return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')
}

// No invite is in a query string, public asset or referrer. The one-time
// installer only puts a digest of a randomly generated key in the Worker.
export default {
  async fetch(request,env) {
    const url=new URL(request.url)
    if(!url.pathname.startsWith('/api/'))return env.ASSETS.fetch(request)
    if(request.headers.get('Origin')!==url.origin)return denied()
    const check=url.pathname==='/api/entry'&&request.method==='POST'
    const open=url.pathname==='/api/room'&&request.headers.get('Upgrade')?.toLowerCase()==='websocket'
    if(!open&&!check)return denied()
    const protocols=request.headers.get('Sec-WebSocket-Protocol')?.split(',').map(p=>p.trim())||[]
    const key=check?request.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1]:
      protocols.length===2&&protocols[0]===version?protocols[1]:''
    if(!key||!roomKey.test(key)||await digest(key)!==env.ROOM_DIGEST)return denied()
    if(check)return new Response(null,{status:204,headers:{'Cache-Control':'no-store'}})
    // Strip the credential before forwarding to the room.
    const target=env.ROOM.getByName('our-study-room')
    return target.fetch('https://room.internal/session',{headers:{Upgrade:'websocket','Sec-WebSocket-Protocol':version}})
  }
}

function storage(sql){
  sql.exec(`CREATE TABLE IF NOT EXISTS extras(key TEXT PRIMARY KEY,value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS people(profile TEXT PRIMARY KEY, info TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions(id INTEGER PRIMARY KEY,profile TEXT NOT NULL,subject TEXT NOT NULL,
      started INTEGER NOT NULL,ended INTEGER NOT NULL,seconds INTEGER NOT NULL DEFAULT 0);
    CREATE INDEX IF NOT EXISTS history ON sessions(profile,started DESC);
    CREATE TABLE IF NOT EXISTS chat(seq INTEGER PRIMARY KEY, msg TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS library_spots(code TEXT PRIMARY KEY, seat TEXT)`)
  return {
    read:key=>JSON.parse(sql.exec('SELECT value FROM extras WHERE key=?',key).toArray()[0]?.value??'null'),
    write:(key,value)=>sql.exec('INSERT OR REPLACE INTO extras(key,value) VALUES(?,?)',key,JSON.stringify(value)),
    focus:(profile,start,end,skip)=>sql.exec(focusSQL,end,start,profile,skip,start,end).one().ms,
    spot:code=>sql.exec('SELECT seat FROM library_spots WHERE code=?',code).toArray()[0]?.seat??null,
    saveSpot:(code,seat)=>sql.exec('INSERT OR REPLACE INTO library_spots(code,seat) VALUES(?,?)',code,seat),
    passport:profile=>JSON.parse(sql.exec('SELECT info FROM people WHERE profile=?',profile).toArray()[0]?.info||'null'),
    remember({profile,player}){
      const {name,look,joined,goal,pose}=player
      sql.exec('INSERT OR REPLACE INTO people(profile,info) VALUES(?,?)',profile,JSON.stringify({name,look,joined,goal,pose}))
    },
    people:()=>sql.exec('SELECT COUNT(*) AS n FROM people').one().n,
    begin:(profile,subject,now)=>sql.exec('INSERT INTO sessions(profile,subject,started,ended) VALUES(?,?,?,?) RETURNING id',profile,subject,now,now).one().id,
    setDuration:(id,seconds)=>sql.exec('UPDATE sessions SET seconds=? WHERE id=?',seconds,id),
    running:(id,profile)=>sql.exec('SELECT subject,started AS startedAt,seconds FROM sessions WHERE id=? AND profile=?',id,profile).toArray()[0],
    save:(m,time)=>sql.exec('UPDATE sessions SET ended=? WHERE id=?',Math.max(m.player.study.startedAt,time),m.active),
    discard:id=>sql.exec('DELETE FROM sessions WHERE id=?',id),
    stats:(m,time)=>statistics(m,time,sql.exec('SELECT subject,started,ended FROM sessions WHERE profile=? AND id!=? ORDER BY started DESC',m.profile,m.active??0)),
    messages:()=>sql.exec('SELECT msg FROM chat ORDER BY seq').toArray().map(row=>JSON.parse(row.msg)),
    message(msg){
      sql.exec('INSERT INTO chat(msg) VALUES(?)',JSON.stringify(msg))
      sql.exec('DELETE FROM chat WHERE seq<=(SELECT MAX(seq) FROM chat)-50')
    },
    empty:()=>sql.exec('DELETE FROM chat')
  }
}

const send=(ws,payload)=>{
  if(ws.readyState===1)ws.send(JSON.stringify(payload))
}
function dates(tz){
  try{return calendar(tz)}catch{return calendar('UTC')}
}
function attach(m){
  // This attachment survives hibernation. Keep study logs, goals, chat and
  // outfits out of the 2 KiB attachment, restoring them from SQLite instead.
  const {id,zone,x,z,yaw,seat,mode,voice,muted,study}=m.player
  m.ws.serializeAttachment({id,zone,x,z,yaw,seat,mode,voice,muted,profile:m.profile,tz:m.tz,
    active:m.active,tool:study?.tool,date:m.date})
}

export class StudyRoom extends DurableObject {
  constructor(ctx,env){
    super(ctx,env)
    this.store=storage(ctx.storage.sql)
    this.room={code:'AUC',members:new Map(),messages:[],spot:this.store.spot('AUC')}
    this.clients=new Map()
    this.next=null
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping','pong'))
    for(const ws of ctx.getWebSockets()){
      const info=ws.deserializeAttachment()
      if(!info?.profile)continue
      const {profile,tz,active,tool,date,...position}=info
      const saved=this.store.passport(profile)
      if(!saved)continue
      const study=active?this.store.running(active,profile):null
      if(study)study.tool=tool==='laptop'?'laptop':'notebook'
      const m=this.register(ws,profile,tz,{...saved,...position,study:study||null},study?active:null)
      // An alarm can wake the room after midnight. The newly loaded stats
      // already reflect today, but the connected browsers still show yesterday.
      if(Number.isInteger(date))m.date=date
    }
    if(this.room.members.size){
      this.room.messages=this.store.messages()
      this.room.garden.refresh(true)
    }
  }

  fetch(){
    if(this.ctx.getWebSockets().length>=16)return new Response('Room busy',{status:429})
    const [client,server]=Object.values(new WebSocketPair())
    this.ctx.acceptWebSocket(server)
    return new Response(null,{status:101,webSocket:client,headers:{'Sec-WebSocket-Protocol':version}})
  }

  register(ws,profile,tz,player,active=null){
    const socket={id:player.id,emit:(event,data)=>send(ws,{event,data})}
    const m={ws,profile,tz,calendar:dates(tz),player,active,socket,room:this.room,events:new Map()}
    player.stats=this.store.stats(m,Date.now())
    this.clients.set(ws,m)
    this.room.members.set(player.id,m)
    joinGarden(m,this.store,Date.now)
    const on=(event,handle,burst=10,rate=4)=>m.events.set(event,{handle,take:bucket(burst,rate)})
    bindActions(on,()=>m,{
      store:this.store,now:Date.now,remember:this.store.remember,
      endStudy:member=>finishSession(member,Date.now(),this.store),
      publish:()=>{
        attach(m)
        broadcast(this.room,'player',m.player)
        return {player:m.player}
      }
    })
    return m
  }

  async enter(ws,data){
    if(typeof data.token!=='string'||!/^[0-9a-f]{48}$/.test(data.token))return fail('Invalid passport key.')
    const profile=await digest(data.token)
    if(this.clients.has(ws)||ws.readyState!==1)return fail('Already connected.')
    const previous=[...this.clients.values()].find(m=>m.profile===profile)
    if(!previous&&this.room.members.size>=8)return fail('There are already eight friends here.')
    let tz=clean(data.tz,80)||'UTC'
    try{calendar(tz)}catch{tz='UTC'}
    const saved=this.store.passport(profile)
    const name=clean(data.name,24),look=appearance(data.look),fields=profileFields(data)
    if(!name||!look||!fields)return fail('Check your name, outfit and goal.')
    if(previous){
      this.leave(previous.ws)
      previous.ws.close(4001,'Open on another tab')
    }
    if(!this.room.members.size)this.store.empty()
    const host=this.room.members.values().next().value?.player
    const slot=this.room.members.size
    const defaultPartner=!saved&&name==='Mochi'&&this.store.people()===1
    const player={
      id:crypto.randomUUID(),name,look,goal:'',pose:'',joined:Date.now(),...fields,...saved,
      zone:'auc',x:0,z:-6.75+slot*1.27,yaw:.14,seat:null,study:null,mode:'open',voice:false,
    }
    if(defaultPartner){
      player.name='Coco'
      player.look={species:'brown',outfit:'overalls',hat:'sprout',glasses:'round',scarf:'none'}
    }
    if(!saved&&[...this.clients.values()].some(m=>m.player.name===player.name)){
      player.name=['Mochi','Coco','Peach','Taro','Honey','Biscuit','Mint','Boba'].find(n=>![...this.clients.values()].some(m=>m.player.name===n))
    }
    const m=this.register(ws,profile,tz,player)
    if(!saved)this.store.remember(m)
    attach(m)
    broadcast(this.room,'player',player,m.socket)
    this.room.garden.refresh(true)
    this.schedule()
    return {garden:this.room.garden.snapshot(),code:this.room.code,id:player.id,hostId:host?.id,now:Date.now(),messages:this.room.messages,spot:this.room.spot,
      players:[...this.clients.values()].map(v=>v.player)}
  }

  async webSocketMessage(ws,message){
    if(typeof message!=='string'||message.length>65536){ws.close(1009,'Message too large');return}
    let ack
    try{
      const {event,data,id}=JSON.parse(message)
      ack=Number.isSafeInteger(id)?id:undefined
      const reply=result=>{if(ack!==undefined)send(ws,{ack,result:{ok:true,...result}})}
      if(!object(data))return reply(fail('Invalid data.'))
      if(event==='enter')return reply(await this.enter(ws,data))
      const m=this.clients.get(ws),action=m?.events.get(event)
      if(!action)return reply(fail('Join the room first.'))
      if(!action.take())return reply(fail('Please slow down and try again.'))
      const result=action.handle(data)
      if(result?.ok!==false){
        if(event==='move')attach(m)
        if(event==='chat')this.store.message(this.room.messages.at(-1))
        if(event==='study')this.store.setDuration(m.active,m.player.study.seconds)
        if(['study','place','stop','goal'].includes(event))this.schedule()
      }
      reply(result)
    }catch{
      if(ack!==undefined)send(ws,{ack,result:fail('Could not apply this change. Please try again.')})
    }
  }

  schedule(){
    const now=Date.now()
    let at=this.clients.size?this.room.garden.next:Infinity
    for(const m of this.clients.values()){
      // No per-frame writes or always-on timer. While studying we checkpoint
      // at most once a minute, and close a timer exactly at its deadline.
      if(m.active)at=Math.min(at,deadline(m.player),now+60000)
      if(!m.midnight||m.midnight<=now)m.midnight=m.calendar.midnight(m.calendar.day(now)+1)
      at=Math.min(at,m.midnight)
    }
    if(at===Infinity){
      this.next=null
      this.ctx.storage.deleteAlarm()
    }else if(!this.next||at<this.next){
      this.next=at
      this.ctx.storage.setAlarm(at)
    }
  }

  alarm(){
    this.next=null
    const now=Date.now()
    this.room.garden?.refresh()
    for(const m of this.clients.values()){
      if(now>=deadline(m.player)){
        finishSession(m,now,this.store)
        attach(m)
      }else{
        if(m.active)this.store.save(m,now)
        if(m.date===m.calendar.day(now))continue
        m.player.stats=this.store.stats(m,now)
        attach(m)
      }
      broadcast(this.room,'player',m.player)
    }
    this.schedule()
  }

  leave(ws){
    const m=this.clients.get(ws)
    if(!m)return
    finishSession(m,Date.now(),this.store)
    this.room.garden.release(m)
    this.clients.delete(ws)
    this.room.members.delete(m.player.id)
    ws.serializeAttachment(null)
    if(!this.room.members.size){
      this.room.garden.halt()
      this.room.messages=[]
      this.store.empty()
    }else {
      broadcast(this.room,'left',{id:m.player.id})
      this.room.garden.refresh(true)
    }
    this.schedule()
  }
  webSocketClose(ws,code,reason){
    try{this.leave(ws)}
    finally{
      // Hibernatable sockets require an explicit close acknowledgement.
      if(code>=1000&&code<5000&&![1004,1005,1006,1015].includes(code))ws.close(code,reason)
      else ws.close()
    }
  }
  webSocketError(ws){
    try{this.leave(ws)}finally{ws.close()}
  }
}

