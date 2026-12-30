import '@fontsource/fredoka/latin-500.css'
import '@fontsource/fredoka/latin-600.css'
import '@fontsource/fredoka/latin-700.css'
import '@fontsource/nunito/latin-800.css'
import './style.css'
import { io } from 'socket.io-client'
import { onlineSocket, sharedKey, sharedUrl, invitationScreen } from './online.js'
import { makeWorld, portrait } from './world'
import { makePlot } from './plot.js'
import { makeDaily } from './daily.js'
import { makePlanner } from './planner.js'
import { makeLearning } from './learning.js'
import './voice.css'
import { makeVoice } from './voice'
import { catalog } from './avatars'
import { icon as i, art } from './icons'
import {floors,floorIds,planFor,inLibrary,librarySpot,seatTitle as seatName} from '../library.js'
import {makeGuide} from './library/guide.js'
import './library/guide.css'

const $=q=>document.querySelector(q)
const all=q=>[...document.querySelectorAll(q)]
const safe=text=>String(text??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))
const zones={cafe:['Honey Café','Coffee'],garden:['Bloom Garden','Trees'],plaza:['Clover Plaza','Building2'],classroom:['Classroom','GraduationCap'],room:['My Room','House'],street:['Biscuit Street','Coffee']}
const places=Object.entries(zones)
zones.plot=['Our Garden','Leaf']
for(const id of floorIds)zones[id]=['AUC · '+floors[id].short,'BookOpen']
const modes={open:'Available',focus:'Focus',dnd:'Do Not Disturb'}
const pad=n=>String(Math.floor(n)).padStart(2,'0')
const timer=n=>(n>=3600?Math.floor(n/3600)+':':'')+pad(n%3600/60)+':'+pad(n%60)
const duration=n=>n>=3600?Math.floor(n/3600)+'h '+Math.floor(n%3600/60)+'m':n>=60?Math.floor(n/60)+'m':n?n+'s':'0m'
const date=n=>new Date(n).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})
const roundedButton=(id,label,svg)=>`<button type="button" class="round" id="${id}" aria-label="${label}" title="${label}">${svg}</button>`
const button=(id,label,cls='')=>`<button type="button" id="${id}" class="btn ${cls}">${label}</button>`
const fresh=()=>Array.from(crypto.getRandomValues(new Uint32Array(6)),x=>x.toString(16).padStart(8,'0')).join('')
const defaultLook={species:'polar',hat:'berry',outfit:'rose',glasses:'none',scarf:'none'}
const buddyLook={species:'brown',hat:'sprout',outfit:'overalls',glasses:'round',scarf:'none'}
const defaults={token:fresh(),look:defaultLook,name:'Mochi',goal:'',pose:'',joined:Date.now()}
const prefs={...defaults,...JSON.parse(localStorage.getItem('study.profile')||'{}')}
let lan=[],firstVisit=!localStorage.getItem('study.profile')
// Duplicate tabs keep one passport. The server finalizes an existing clock
// before a replacement socket can start a new one.
function save(){localStorage.setItem('study.profile',JSON.stringify(prefs))}
const online=import.meta.env.MODE==='online'
const invite=!online&&new URLSearchParams(location.hash.slice(1)).get('invite')
let landing=!online&&!invite&&new URLSearchParams(location.search).get('place')
let city,spot
const socket=online?onlineSocket():io({autoConnect:false,auth:{invite}})
const members=new Map()
const roster=()=>[...members.values()]
let mine,code='',messages=[],unread=0,offset=0,world,toastTimeout,dialog='',connecting=false,ready=false
let breakEnd=0,activeProfile,settings={mode:'stopwatch',minutes:25,rest:5,tool:'notebook',subject:'',focus:'focus',...JSON.parse(localStorage.getItem('study.settings')||'{}')}
const self=()=>members.get(mine)
const quiet=()=>self()?.mode==='dnd'
const now=()=>Date.now()+offset
function elapsed(p,since=0) {
  if(!p?.study)return 0
  return Math.min(p.study.seconds||Infinity,Math.max(0,Math.floor((now()-Math.max(p.study.startedAt,since))/1000)))
}
const buddy={id:'buddy',name:'Maple',look:buddyLook,x:3.295,z:-.48,yaw:0,zone:'cafe',seat:'cafe-1',mode:'focus',study:{startedAt:Date.now(),subject:'Sketching',tool:'notebook'}}
const hasBuddy=()=>members.size===1&&localStorage.getItem('study.buddy')!=='off'&&self()?.seat!==buddy.seat
function notify(text){
  $('#toast').textContent=text;$('#toast').hidden=false
  clearTimeout(toastTimeout);toastTimeout=setTimeout(()=>$('#toast').hidden=true,3400)
}
function request(event,body={}){
  return new Promise(resolve=>{
    if(!socket.connected){notify('Reconnecting to your room…');resolve(null);return}
    socket.timeout(6200).emit(event,body,(err,res)=>{
      if(err||!res?.ok){notify(res?.error||'Could not reach the room. Please try again.');resolve(null)}
      else resolve(res)
    })
  })
}
const change=async body=>!!(await request('change',body))
const voice=makeVoice(socket,{change,notify,show})
const planner=makePlanner({$,safe,show,request,self,profile,i})
socket.on('planChanged',planner.changed)
const learning=makeLearning({$,safe,show,notify,request,roster,self,profile,studyMenu})
const plot=makePlot({$,all,safe,button,i,show,close,notify,request,self,roster,walkTo:dest=>world.walkTo(dest),travel,busy:()=>!!dialog})
const daily=makeDaily({$,safe,show,button,i,request,self,roster,now,close,collection:()=>plot.collection()})
let goods=[]
function drawPlot(){
  world.garden(goods)
  plot.sync(goods)
}
socket.on('goals',value=>{if(!connecting&&self())daily.sync(value)})
socket.on('cargo',item=>{
  if(connecting||!self())return
  const n=goods.findIndex(i=>i.id===item.id)
  if(n>=0)goods[n]=item
  else goods.push(item)
  drawPlot()
})
socket.on('rewards',items=>{
  if(connecting||!self())return
  goods.push(...items.filter(item=>!goods.some(g=>g.id===item.id)))
  drawPlot()
  plot.reveal(items)
})
function show(type,title,content,variant=''){
  world?.clearWalk()
  if(!dialog)$('#toast').hidden=true
  stopTyping()
  dialog=type;$('#chatPanel').hidden=true
  const overlay=$('#overlay'),panel=$('#panel')
  overlay.hidden=false
  panel.className=variant
  panel.innerHTML=`<header><h2 id="panelTitle">${title}</h2>${roundedButton('close','Close',i('X',19))}</header>${content}`
  panel.scrollTop=0
  $('#close').onclick=close
  $('#close').focus({preventScroll:true})
}
function close(){
  stopTyping()
  $('#overlay').hidden=true;dialog='';$('#panel').innerHTML=''
  $('#chatPanel').hidden=true
  if(!self()&&socket.connected&&!connecting&&!invite)rooms()
}
$('#overlay').addEventListener('click',e=>{if(e.target===$('#overlay'))close()})
function hud(){
  $('#hud').innerHTML=`
    <div class="corner nw">
      <button id="passport" aria-label="My passport" title="View study passport"><span class="pic"><img id="avatar" alt=""></span><span><b id="name"></b><small id="status"></small></span></button>
      <button id="location" class="chip"><span id="locationArt"></span><span><b id="zone"></b><small><em></em><span id="count"></span></small></span>${i('ChevronRight',17)}</button>
    </div>
    <div class="wordmark">Study <span>Together</span><i>♥</i></div>
    <div class="corner ne">
      <button class="chip" id="today" title="Study time today">${i('Clock',19,'#b6dfcc')}<span id="total"></span><span class="wide">today</span></button>
      <button class="chip" id="streak" title="Study streak">${i('Flame',21,'#ffad61')}<span></span></button>
      <button class="chip" id="stars" title="Focus stars">${i('Star',21,'#ffdc71')}<span></span></button>
      ${roundedButton('prefs','Settings & help',i('Settings',21,'#f7cd88'))}
    </div>
    <div class="corner friends">
      <button id="invite" class="chip">${i('UserRoundPlus',19)} Invite</button>
      ${roundedButton('group','Room members',i('UsersRound',24,'#b0dcea'))}
      ${roundedButton('voice','Turn on voice chat',i('MicOff',21))}
    </div>
    <div class="corner sw">
      <button id="chat" class="chip">${art('chat',24)} Chat <b hidden></b>${i('ChevronRight',15)}</button>
      <button id="map" aria-label="Map"><span>${art('map',48)}</span><b>Map</b></button>
    </div>
    <div class="corner se">
      ${roundedButton('wardrobe','Wardrobe',art('shirt',35))}
      ${roundedButton('emotes','Emotes',art('hearts',32))}
      ${roundedButton('studio','Photo studio',art('photo',31))}
      ${roundedButton('sit','Sit down',art('seat',33))}
      <button id="study">${art('alarm',61)}<b>Study</b></button>
    </div>
    <div id="camera" class="chip">${roundedButton('out','Zoom out',i('Minus',17))}${roundedButton('center','Reset camera',i('Maximize',16))}${roundedButton('in','Zoom in',i('Plus',17))}</div>
    <button id="duo" hidden title="Shared focus goal and rewards"></button>
    <button id="live" hidden></button>`
  const handlers={passport:()=>profile(mine),location:()=>inLibrary(self().zone)?library.guide():map(),group:friends,invite:rooms,duo:daily.menu,voice:voice.open,chat:chat,map,wardrobe,emotes,studio,
    sit:()=>self().seat?stand():sit(),study:studyMenu,live:studyMenu,center:world.resetCamera,in:()=>world.zoomBy(.21),out:()=>world.zoomBy(-.21),
    today:()=>profile(mine),streak:()=>profile(mine,true),stars:()=>profile(mine,true),prefs:preferences}
  for(const [k,fn] of Object.entries(handlers))$('#'+k).onclick=()=>{if(self())fn()}
}
function label(p){
  const work=p.study?`<small>Working · Studied for ${timer(elapsed(p))}</small>`:''
  const status=p.mode==='dnd'?' · Do Not Disturb':p.mode==='focus'&&!p.study?' · Focus':''
  return `<button class="bubble ${p.id===mine?'own':''}" title="${safe(p.name)}${p.seat?' · '+seatName(p):''}"><span>${p.id!==mine?'<em></em>':''}${safe(p.name.slice(0,16))}${p.voice?i(p.muted?'MicOff':'Mic',13):''}${status}</span>${work}</button>`
}
function sync(){
  const p=self()
  if(!p)return
  const players=roster()
  voice.sync(players,mine)
  world.sync(hasBuddy()?[...players,buddy]:players,mine)
  drawPlot()
  learning.sync()
  $('#name').textContent=p.name
  $('#status').innerHTML=`<em class="${p.mode}"></em>${modes[p.mode]}`
  $('#avatar').src=portrait(p.look,true,.06,p.pose)
  const auc=inLibrary(p.zone)
  $('#locationArt').innerHTML=auc?art('auc',37):p.zone==='cafe'?art('cafe',39):i(zones[p.zone][1],29,'#c3dfac')
  $('#zone').textContent=zones[p.zone][0]
  $('#location').title=auc?'AUC Library guide · Floor '+floors[p.zone].level:'Map'
  $('#count').textContent=players.filter(m=>m.zone===p.zone).length+' here'+(auc?' · Floor guide':'')
  $('#voice').innerHTML=i(p.voice&&!p.muted?'Mic':'MicOff',21)
  $('#voice').classList.toggle('on',p.voice)
  $('#voice').title=p.zone==='auc2'?'Silent floor · Voice off':p.voice?'Voice settings':'Join voice chat'
  $('#voice').ariaLabel=$('#voice').title
  $('#sit').innerHTML=p.seat?i('ArrowUpFromLine',25):art('seat',33)
  $('#sit').title=p.seat?'Stand up':'Sit down'
  $('#sit').ariaLabel=$('#sit').title
  $('#study b').textContent=p.study?'Finish':breakEnd?'Break':'Study'
  $('#streak span').textContent=p.stats.streak
  $('#stars span').textContent=p.stats.stars
  if(dialog==='friends')friends()
  updateClock()
}
function updateClock(){
  const p=self()
  if(!p)return
  if(dialog==='library')library.refreshPeople()
  daily.draw()
  world.refresh()
  $('#total').textContent=duration(p.stats.today+elapsed(p,p.stats.todayStart))
  const live=$('#live'),n=elapsed(p)
  live.hidden=!p.study&&!breakEnd
  if(p.study){
    const left=p.study.seconds?p.study.seconds-n:n
    if($('#sessionElapsed'))$('#sessionElapsed').textContent=timer(n)
    live.innerHTML=`${i(p.study.tool==='laptop'?'Laptop':'NotebookPen',23)}<span><b>${timer(left)}</b><small>${safe(p.study.subject)} · ${settings.mode==='pomodoro'?'Pomodoro':modes[p.mode]}</small></span>${i('CircleStop',22,'#ffbcb0')}`
    document.title=timer(left)+' · '+p.study.subject+' | Study Together'
  }else if(breakEnd){
    const left=Math.max(0,Math.ceil((breakEnd-now())/1000))
    live.innerHTML=`${i('Coffee')} Break · ${timer(left)} ${i('Play',18)}`
    if(!left){
      breakEnd=0;live.hidden=true;$('#study b').textContent='Study'
      notify('Break finished. Ready for another round?')
      if(dialog==='break')studyMenu()
    }
  }else document.title='Study Together'
  if(dialog==='profile'){
    const m=members.get(activeProfile)
    if(m&&$('#profileToday')){
      $('#profileToday').textContent=duration(m.stats.today+elapsed(m,m.stats.todayStart))
      $('#profileWeek').textContent=duration(m.stats.week+elapsed(m,m.stats.weekStart))
      if($('#currentTime'))$('#currentTime').textContent=timer(elapsed(m))
    }
  }
}
async function enter(requested=''){
  if(connecting)return
  connecting=true
  const result=await request('enter',{code:requested,...prefs,tz:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'})
  connecting=false
  if(!result){
    if(online){
      if(socket.connected)$('#loading p').textContent='Couldn’t join. If eight friends are already here, wait for a seat and reload.'
      return
    }
    if(invite){$('#loading p').textContent='Couldn’t join. Please check with your partner and open the link again.';return}
    if(!self()){$('#loading').hidden=true;rooms()}
    return
  }
  voice.enter(result.code)
  mine=result.id;code=result.code;messages=result.messages;offset=result.now-Date.now()
  lan=result.lan||[]
  city=result.city
  spot=librarySpot(result.spot)
  sharingBadge()
  if(!ready)buddy.study.startedAt=now()
  history.replaceState({},'',online?sharedUrl():location.pathname+'?room='+encodeURIComponent(code)+(invite?location.hash:''))
  members.clear();result.players.forEach(p=>members.set(p.id,p))
  if(!invite&&!online)localStorage.setItem('study.lastRoom',code)
  goods=result.garden?.items??[]
  daily.sync(result.garden?.goals)
  if(invite||online){
    const {name,look,joined,goal,pose}=self()
    Object.assign(prefs,{name,look,joined,goal,pose})
    firstVisit=false
    save()
  }
  if(firstVisit&&roster().some(p=>p.id!==mine&&p.name===prefs.name)){
    const names=['Coco','Peach','Taro','Biscuit','Miso','Honey','Boba','Mint']
    const name=names.find(n=>!roster().some(p=>p.name===n))
    if(await change({name,look:buddyLook})){
      Object.assign(prefs,{name,look:buddyLook});save()
    }
  }
  if(requested||members.size>1)firstVisit=false
  unread=0;breakEnd=0;$('#chat b').hidden=true
  const host=members.get(result.hostId)
  if(host&&(host.zone!==self().zone||inLibrary(host.zone))&&!self().study)await request('place',world.arrival(host.zone,roster().filter(p=>p.id!==mine),host))
  else if(!host&&!self().study&&inLibrary(landing))await request('place',world.arrival(landing,roster().filter(p=>p.id!==mine)))
  landing=null
  close();sync()
  if(host){
    notify('You’re here with '+host.name+'! Tap Study to sit together.')
  }else if(ready)notify((online?'Our room':'Room '+code)+' · '+members.size+' here')
  $('#loading').hidden=ready
}
socket.on('connect',()=>enter(code||new URLSearchParams(location.search).get('room')||
  (!online&&!invite&&localStorage.getItem('study.lastRoom'))||''))
socket.on('disconnect',reason=>{
  stopTyping()
  voice.disconnect(reason)
  if(reason==='io server disconnect'){
    $('#loading').hidden=false
    $('#loading p').textContent=invite?'Your partner ended sharing. Ask for a new link to study together again.':'This profile is open elsewhere. Reload to play here.'
  }else{
    $('#loading').hidden=false
    $('#loading p').textContent='Reconnecting… Any active study time will be saved.'
  }
})
let retryInvite
socket.on('connect_error',err=>{
  clearTimeout(retryInvite)
  if(online){$('#loading p').textContent='Waiting for your shared room. Retrying…';return}
  if(invite&&err.message==='Invitation in use')retryInvite=setTimeout(()=>socket.connect(),4500)
  $('#loading p').textContent=invite||location.hostname.endsWith('.trycloudflare.com')
    ?err.message==='Invitation in use'?'This link is already open. Close the other tab and we’ll reconnect you.':
    socket.active?'Trying to reach your partner… If this continues, ask for a new link.':'Ask your partner to send you a fresh link and open the whole message.'
    :'Waiting for the room server. Retrying…'
})
socket.on('cityState',next=>{
  const was=city?.state
  city=next
  sharingBadge()
  if(dialog==='rooms')rooms()
  else if(!quiet()&&was!==next.state){
    if(next.state==='online')notify('Your link is ready. Tap Sharing to copy it.')
    if(next.state==='error')notify(next.message)
  }
})
socket.on('player',p=>{
  if(connecting||!mine)return
  const prev=members.get(p.id)
  members.set(p.id,p)
  if(!prev&&!quiet()&&!dialog)notify(p.name+' joined the room')
  sync()
  if(dialog==='profile'&&activeProfile===p.id)profile(p.id,!!$('#panel .chart'))
  if(p.id===mine&&prev?.study&&!p.study)finished(prev.study,p.stats.total-prev.stats.total)
})
socket.on('left',({id})=>{
  const p=members.get(id)
  members.delete(id);sync()
  if((dialog==='profile'||dialog==='planner')&&id===activeProfile)close()
  if(p&&!quiet())notify(p.name+' left the room')
})
socket.on('move',data=>{
  const p=members.get(data.id)
  if(p)Object.assign(p,{x:data.x,z:data.z,yaw:data.yaw})
  world.move(data)
})
socket.on('spot',data=>{
  if(connecting||!self())return
  spot=librarySpot(data.spot)
  library.spotControls()
})
socket.on('typing',({id,active})=>{
  if(!quiet()||!active)world.typing(id,active)
})
socket.on('chat',m=>{
  messages.push(m);messages=messages.slice(-50)
  if(!$('#chatPanel').hidden)drawMessages()
  else if(m.id!==mine&&!quiet()){
    $('#chat b').hidden=false;$('#chat b').textContent=++unread
  }
  if(m.id===mine||!quiet())world.say(m.id,m.text)
})
socket.on('emote',({id,kind,target})=>{
  if(quiet()&&id!==mine)return
  world.reaction(id,kind,target||((hasBuddy()&&id===mine)?'buddy':null))
})
function copy(value,success=()=>notify('Copied to clipboard')){
  if(navigator.clipboard?.writeText)navigator.clipboard.writeText(value).then(success,()=>fallback())
  else fallback()
  function fallback(){
    const input=document.createElement('textarea')
    document.body.append(input);input.value=value;input.select()
    if(document.execCommand('copy'))success()
    else window.prompt('Copy this invitation',value)
    input.remove()
  }
}
function sharingBadge(){
  const el=$('#invite')
  if(!el)return
  if(online){
    el.innerHTML=i('Link',18)+' Our link'
    el.onclick=rooms
    return
  }
  const live=['starting','online'].includes(city?.state)
  el.classList.toggle('sharing',live)
  el.innerHTML=invite?art('hearts',22)+' Together':live?'<em></em> Sharing':i('UserRoundPlus',19)+' Invite'
  if(invite)el.onclick=friends
}
function cityPanel(){
  const {state,partners=[],links=[],message}=city
  if(state==='busy')return '<p>Another window on this computer is sharing a room.</p>'
  const remaining=partners.filter(p=>!links.some(link=>link.slot===p.slot))
  const heading=state==='online'?(links.some(l=>l.connected)?'Together at last!':'Your link is ready'):state==='starting'?'Making your link…':'Study from different cities'
  const artPair=`<div class="pair" aria-hidden="true"><img src="${portrait(self().look,false,.25,'wave')}" alt="">${art('hearts',43)}<img src="${portrait(buddyLook,false,-.25,'shy')}" alt=""></div>`
  const add=`${remaining.length?`<label for="partner">Who’s joining?</label><select id="partner">${remaining.map(p=>`<option value="${p.slot}">${safe(p.name)} · Saved passport</option>`).join('')}<option value="">Someone new</option></select>`:''}
    ${button('makeLink',i('Link',19)+(links.length?' Make another link':' Create private link'),'green full')}`
  return `<div class="city">${artPair}<h3>${heading}</h3>
    ${state==='starting'?`<p>Connecting to Cloudflare. This can take about a minute.</p>
      ${button('stopLink','Cancel','full')}`:state==='online'?`
      <p>Send a link to just one person. Keep this tab and the Study Together window open.</p>
      ${links.map((l,n)=>`<div class="ticket">
        <strong>${l.connected?'<em></em> ':''}${safe(l.name||('Guest '+(n+1)))}${l.connected?' is here':''}</strong>
        <button class="btn green" type="button" id="copyCity${n}" data-link="${n}">${i('Copy',17)} Copy link</button></div>`).join('')}
      <p class="small">Anyone with a link can open that guest’s passport. The links expire when you end sharing.</p>
      ${links.length<7?`<details><summary>Invite another friend</summary>${add}</details>`:''}
      ${button('stopLink','End sharing','full')}`:`
      ${message?`<p class="warning">${safe(message)}</p>`:'<p>Send one link. Your partner taps it on a phone or computer and joins you here. No account or download needed.</p>'}
      ${add}
      <p class="small">Cloudflare connects you while this computer stays on. Each link opens one guest passport saved on this computer.</p>`}
    </div>`
}
function rooms(){
  if(online){
    show('rooms','Our private room',`<div class="city">
      <div class="pair"><img src="${portrait(self().look,false,.2,'wave')}" alt="">${art('hearts',44)}<img src="${portrait(roster().find(p=>p.id!==mine)?.look||buddyLook,false,-.2,'shy')}" alt=""></div>
      <h3>One link for both of us</h3><p>You can both bookmark this link and come back anytime, even when the other person is offline.</p>
      ${button('copyRoom',i('Copy',17)+' Copy our link','green full')}
      <p>Keep it private. Anyone with the full link can join. Use the same browser each time to keep your passport.</p>
      ${button('roomFriends',i('UsersRound',19)+' Room friends · '+members.size+'/8','full')}</div>`)
    $('#copyRoom').onclick=()=>copy(sharedUrl(),()=>{
      $('#copyRoom').innerHTML=i('Check',17)+' Copied'
      notify('Copied! Send the whole link in a private message.')
    })
    $('#roomFriends').onclick=friends
    return
  }
  if(invite)return friends()
  const local=['localhost','127.0.0.1'].includes(location.hostname)
  const link=new URL(location.href)
  if(local&&lan.length)link.hostname=lan[0]
  const canCopy=!local||lan.length
  const other=`
    ${self()?`<div class="inviteCode"><small>Your private room · ${members.size}/8</small><b>${code}</b>
      <div class="row">${button('copyCode',i('Copy',17)+' Copy code') }${canCopy?button('link',i('Link',17)+' Copy invite','green'):''}</div></div>
      ${canCopy?`<p>${local?'For friends on this Wi-Fi only.':'Share privately. Friends can see your study passport.'}</p>
      <input aria-label="Room invitation" id="inviteUrl" readonly value="${safe(link.href)}">`:''}`:''}
    <form id="join"><label>Join a room</label><div class="row"><input id="code" placeholder="6-letter code" maxlength="6" required minlength="6" autocomplete="off"><button class="btn yellow">Join</button></div></form>
    ${button('create',i('Plus',19)+' Create a new room','full')}`
  const anytime=local?`<details class="moreRooms"><summary>One link even when my PC is off</summary>
    <p>For a room you can both bookmark, use the separate <b>Study-Together-Online-Setup</b> folder on Windows. Double-click <b>Set up our link</b>. Only one of you needs to set it up.</p>
    <p>When you’re ready, sign in to Cloudflare on its free plan and choose <b>Publish my room</b>. Copy the whole private link and save it on both devices. This room has its own passports and study history.</p></details>`:''
  show('rooms',city?'Invite a friend':'Study rooms',city?cityPanel()+anytime+`<details class="moreRooms"><summary>More room options</summary>${other}</details>`:other+anytime)
  if(self()){
    $('#copyCode').onclick=()=>copy(code)
    if(canCopy){
      $('#link').onclick=()=>copy(link.href)
      $('#inviteUrl').onclick=e=>e.target.select()
    }
  }
  const control=async(action,slot)=>{
    const result=await request('city',{action,slot})
    if(result){city=result.city;sharingBadge()}
    if(dialog==='rooms')rooms()
  }
  if($('#makeLink'))$('#makeLink').onclick=e=>{
    e.currentTarget.disabled=true;control('start',$('#partner')?.value)
  }
  if($('#stopLink'))$('#stopLink').onclick=()=>control('stop')
  all('[data-link]').forEach(b=>b.onclick=()=>copy(city.links[Number(b.dataset.link)].link,()=>{
    b.innerHTML=i('Check',17)+' Copied'
    notify('Copied! Paste the link into your private chat.')
    setTimeout(()=>b.innerHTML=i('Copy',17)+' Copy link',4000)
  }))
  const go=key=>{
    if(self()?.study){notify('Finish studying before switching rooms.');return}
    if(['starting','online'].includes(city?.state))return notify('End sharing before switching rooms.')
    enter(key)
  }
  $('#join').onsubmit=e=>{e.preventDefault();go($('#code').value.trim().toUpperCase())}
  $('#create').onclick=()=>go('')
}
function friends(){
  show('friends','Room friends',`<div class="friendList">${roster().map(p=>`<button data-id="${p.id}"><img alt="" src="${portrait(p.look,true,.06,p.pose)}"><span>${safe(p.name)}${p.id===mine?' (you)':''}<small>${zones[p.zone][0]} · ${p.seat?seatName(p):'Walking'} · ${p.study?'Working':modes[p.mode]}</small></span>${i('ChevronRight')}</button>`).join('')}</div>${button('more',i('UserRoundPlus')+' Invite a friend','green full')}`)
  all('[data-id]').forEach(b=>b.onclick=()=>profile(b.dataset.id))
  if(invite){
    $('#more').textContent='Find my partner'
    $('#more').onclick=async()=>{
      const other=roster().find(p=>p.id!==mine)
      if(!other)return notify('Waiting for your partner to reconnect.')
      meet(other.id)
    }
  }else $('#more').onclick=rooms
}
const library=makeGuide({$,all,safe,self,roster,show,close,notify,button,map,travel,meet,studyMenu,request,
  portrait,duration,today:()=>self().stats.today+elapsed(self(),self().stats.todayStart),getSpot:()=>spot,visitSpot})
function map(){
  const auc=inLibrary(self().zone),n=roster().filter(p=>inLibrary(p.zone)).length
  show('map','Where shall we go?',`<button class="campus" data-place="auc">
    ${art('auc',57)}<span><b>AUC Library</b><small>New Cairo · 5 floors · ${n} here</small></span>${i('ChevronRight',21)}</button>
    <div class="spotBar" id="librarySpot" hidden></div>
    <button class="campus" data-place="plot" style="background:#dcedc9;margin-block:10px">
    ${i('Trees',40,'#9fce91')}<span><b>Our Garden</b><small>${goods.filter(g=>g.placed).length} placed · Grow and build together</small></span>${i('ChevronRight',21)}</button>
    <div class="places">${places.map(([key,[name,ic]])=>`<button data-place="${key}" class="${key===self().zone?'selected':''}">${i(ic,34,'#ffdb9e')}<b>${name}</b><small>${roster().filter(p=>p.zone===key).length} here</small></button>`).join('')}</div><p>Everyone in room <strong>${code}</strong> shares these places.</p>`)
  library.spotControls()
  all('[data-place]').forEach(b=>b.onclick=()=>auc&&b.dataset.place==='auc'?library.guide():travel(b.dataset.place))
}
async function travel(zone,dest,walking=false){
  if(zone===self().zone&&!dest){world.resetCamera();close();return true}
  if(self().study){notify('Finish your study session before moving.');return false}
  if(walking&&zone===self().zone){
    if(self().seat&&!await stand())return false
    close()
    if(world.walkTo(dest))return true
    notify('Choose a clear spot to walk to.')
    return false
  }
  const otherFloor=zone!==self().zone
  if(await request('place',world.arrival(zone,roster().filter(p=>p.id!==mine),dest))){
    breakEnd=0;close();sync();world.resetCamera()
    if(zone==='auc2'&&otherFloor)notify('Silent floor · Voice off, text chat stays open')
    else if(inLibrary(zone)&&otherFloor)notify('AUC Library · '+floors[zone].title+' · Tap Floor guide to explore')
    return true
  }
  return false
}
async function visitSpot(saved){
  if(self().study)return notify('Finish your study session before moving.')
  if(!saved||saved.id!==spot?.id)return notify('Reopen the map to see your current spot.')
  const {zone,index,pair}=saved,seats=planFor(zone).seats
  const choices=[index,index+1].filter(n=>!roster().some(p=>p.id!==mine&&p.seat===zone+'-'+n))
  if(!choices.length)return notify('Both seats at '+pair+' are occupied. Try another table for now.')
  const next=choices[0]
  if(await request('place',{...seats[next],zone,seat:zone+'-'+next})){
    breakEnd=0;close();sync();world.studyCamera()
    notify('Our spot · '+pair+(zone==='auc2'?' · Silent floor, voice off':' · Tap Study to begin'))
  }
}
async function meet(id){
  const friend=members.get(id)
  if(!friend)return notify('Your friend just stepped away.')
  if(self().study)return notify('Finish your study session before moving.')
  if(friend.seat&&inLibrary(friend.zone)){
    const index=Number(friend.seat.split('-')[1])^1,seat=friend.zone+'-'+index
    if(self().seat===seat){close();world.studyCamera();return}
    if(!roster().some(p=>p.seat===seat)){
      if(await request('place',{...planFor(friend.zone).seats[index],zone:friend.zone,seat})){
        breakEnd=0;close();sync();world.studyCamera();notify('Beside '+friend.name+' · Tap Study to begin')
      }
      return
    }
  }
  if(await travel(friend.zone,friend))notify('You’re with '+friend.name+'!')
}
async function sit(index){
  if(self().study)return studyMenu()
  const next=world.findSeat(index)
  if(!next)return notify('That seat is taken. Try another table.')
  if(await request('place',next))notify(seatName(self())+' · Press Study to begin')
}
async function stand(){
  if(self().study){studyMenu();return false}
  breakEnd=0
  const ok=!!await request('place',world.standSpot())
  if(ok)world.resetCamera()
  return ok
}
let typingTimer,typingSent=0
function stopTyping(){
  clearTimeout(typingTimer)
  if(!typingSent)return
  typingSent=0
  world.typing(mine,false)
  if(socket.connected)socket.emit('typing',{active:false})
}
function updateTyping(e){
  if(!e.target.value.trim()||!socket.connected)return stopTyping()
  const ms=Date.now()
  if(!typingSent||ms-typingSent>900){
    typingSent=ms
    world.typing(mine,true)
    socket.emit('typing',{active:true})
  }
  clearTimeout(typingTimer)
  typingTimer=setTimeout(stopTyping,1700)
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopTyping()})
function chat(){
  const panel=$('#chatPanel')
  if(!panel.hidden){close();return}
  close();unread=0;$('#chat b').hidden=true
  panel.innerHTML=`<header><h2>Room chat</h2>${roundedButton('chatClose','Close chat',i('X',18))}</header><div id="messages"></div><form id="send"><input autocomplete="off" maxlength="500" placeholder="Send a message…" aria-label="Message"><button class="btn green" aria-label="Send">${i('Send',19)}</button></form>`
  panel.hidden=false;drawMessages()
  $('#chatClose').onclick=close
  const input=$('#send input')
  input.oninput=updateTyping
  input.onblur=stopTyping
  input.focus()
  $('#send').onsubmit=async e=>{
    e.preventDefault()
    stopTyping()
    const text=input.value.trim()
    if(!text)return
    input.value='';input.focus()
    if(!await request('chat',{text})&&!input.value)input.value=text
  }
}
function drawMessages(){
  const container=$('#messages')
  container.innerHTML=messages.length?messages.map(m=>`<div class="${m.id===mine?'mine':''}"><small>${safe(m.name)} · ${new Date(m.at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</small><span dir="auto">${safe(m.text)}</span></div>`).join(''):'<p>Say hello to your study buddies!<br>Messages stay while the room is occupied.</p>'
  container.scrollTop=container.scrollHeight
}
const reactions={
  heart:['♥','Hearts'],kiss:['😘','Kiss'],hug:['🫂','Hug'],
  snuggle:['💕','Snuggle'],blush:['☺️','Blush'],highfive:['🙌','High five'],
  wave:['👋','Wave'],spin:['💫','Twirl'],giggle:['🤭','Giggle'],
  dance:['🎵','Dance'],cheer:['✨','Cheer'],sleep:['💤','Sleepy']
}
function emotes(){
  const others=roster().filter(p=>p.zone===self().zone&&p.id!==mine&&p.mode!=='dnd')
  show('emotes','Send a little love',`${others.length?`<label for="target">Choose a partner for paired emotes</label><select id="target">${others.map(p=>`<option value="${p.id}">${safe(p.name)}</option>`).join('')}</select>`:''}
    <div class="emoteGrid">${Object.entries(reactions).map(([id,[symbol,name]])=>`<button data-emote="${id}"><b aria-hidden="true">${symbol}</b>${name}</button>`).join('')}</div>`)
  all('[data-emote]').forEach(b=>b.onclick=()=>{
    const target=$('#target')?.value
    request('emote',{kind:b.dataset.emote,target});close()
  })
}
function effect(kind){
  const symbol=['heart','hug','snuggle','blush'].includes(kind)?'♥':reactions[kind][0]
  return [0,1,2,3,4].map(n=>`<span style="--n:${n};--dx:${(n-2)*22}px">${kind==='kiss'?(n===2?'💋':'♥'):symbol}</span>`).join('')
}

function choices(id,options,value){
  return `<div class="choices" id="${id}">${Object.entries(options).map(([k,text])=>`<button type="button" data-key="${k}" class="${k===value?'selected':''}">${text}</button>`).join('')}</div>`
}
function select(id,onChange){
  const list=all('#'+id+' button')
  for(const btn of list)btn.onclick=()=>{
    list.forEach(b=>b.classList.toggle('selected',b===btn))
    onChange(btn.dataset.key)
  }
}
function preferences(){
  show('settings','Settings & help',`
    <label>Availability</label>${choices('presence',modes,self().mode)}
    <p>Focus keeps chat and reactions on. Do Not Disturb hides alerts, reactions and voice. You can still open chat.</p>
    <div class="row"><b>Maple, your solo study buddy</b>${button('buddy',localStorage.getItem('study.buddy')==='off'?'Off':'On','green')}</div>
    <div class="help">
    <b>How to play</b><p>Click or tap the floor to walk. Use WASD or the arrows. Click a chair or press E to sit or stand. Drag to pan, right-drag to turn and scroll to zoom.</p>
    <p>Press M for Map, C for Wardrobe, G for emotes, Space to study and Enter for chat. Tap a name to see their passport.</p>
    <p>Voice is optional. Each friend must enable their mic on HTTPS or localhost.</p></div>
    ${button('roomSettings',i('DoorOpen')+' Create or join a room','full')}`)
  select('presence',async mode=>{
    if(mode==='dnd')voice.stop()
    await change(mode==='dnd'?{mode,voice:false}:{mode})
  })
  $('#buddy').onclick=()=>{
    const next=localStorage.getItem('study.buddy')==='off'?'on':'off'
    localStorage.setItem('study.buddy',next)
    $('#buddy').textContent=next==='on'?'On':'Off';sync()
  }
  if(invite)$('#roomSettings').textContent='See room friends'
  if(online)$('#roomSettings').textContent='Our private link'
  $('#roomSettings').onclick=rooms
}
function profile(id,back=false){
  if(id==='buddy'){
    show('buddy','Meet Maple',`<div class="photo"><img src="${portrait(buddyLook,false,.12,'wave')}" alt=""></div><p>Maple is a virtual study buddy. She keeps you company in the café until a friend joins. You can turn her visits off in Settings.</p>${button('hug','Send a hug','green full')}`)
    $('#hug').onclick=()=>{close();world.reaction(mine,'hug','buddy')};return
  }
  const p=members.get(id)
  if(!p)return notify('That friend has left.')
  activeProfile=id
  const s=p.stats,own=id===mine
  const entries=s.recent.map(a=>`<div class="item"><span>${safe(a.subject)}<small>${date(a.at)}</small></span><b>${timer(a.seconds)}</b></div>`).join('')
  const current=p.study?`<div class="item working"><span>${safe(p.study.subject)}<small>Working · ${seatName(p)}</small></span><b id="currentTime">${timer(elapsed(p))}</b></div>`:''
  show('profile','Study passport',`
    <div class="passport">
    <div class="row">
    <img class="stamp" alt="" src="${portrait(p.look,false,.04,p.pose)}">
    <div class="details"><h3>${safe(p.name)}</h3><small>${zones[p.zone][0]} · ${modes[p.mode]}</small>
    <p>${safe(p.goal)||'One page at a time.'}</p></div>
    </div>
    ${back?`<div class="metrics"><div><b>Lv. ${Math.floor(s.total/3600)+1}</b>Level</div><div><b>${s.stars} ★</b>Stars</div><div><b>${duration(s.total)}</b>All time</div></div>
      <small>Joined ${date(p.joined)} · One level per focused hour</small>
      <label>Activity this week</label>
      <div class="chart">${s.days.map((value,n)=>`<div><small>${duration(value)}</small><div style="height:${4+55*value/Math.max(1,...s.days)}px"></div>${['M','T','W','T','F','S','S'][n]}</div>`).join('')}</div>`:
      `<div class="metrics"><div><b id="profileToday"></b>Today</div><div><b id="profileWeek"></b>This week</div><div><b>${s.streak}d</b>Streak</div></div>
      <button type="button" id="planPreview"></button>
      <label>Study log</label><div class="log">${current+entries||'<p>Take a seat and start your first study session.</p>'}</div>`}
    </div>
    <div class="row">${button('flip',i('FlipHorizontal2',17)+' Flip')}
    ${own?button('edit',i('SquarePen',17)+' Edit','green')+button('photo',i('Camera',17)+' Photo'):button('sendHeart',art('hearts',20)+' Send hearts','yellow')}</div>
    ${own?'':button('findFriend',i('MapPin',17)+' Meet '+safe(p.name),'full green')}`)
  if(!back)planner.mount(p)
  learning.mount(id,'profile')
  if(own)daily.mount()
  if(!own)$('#findFriend').onclick=()=>meet(id)
  $('#flip').onclick=()=>profile(id,!back)
  if(own){$('#edit').onclick=wardrobe;$('#photo').onclick=studio}
  else $('#sendHeart').onclick=()=>{
    if(p.mode==='dnd')return notify('This friend is in Do Not Disturb.')
    request('emote',{kind:'heart',target:id});close()
  }
  updateClock()
}
function wardrobe(){
  const draft={...self().look}
  let tab='species',angle=.12,draw=0
  const tabs={species:'Animal',hat:'Hats',glasses:'Glasses',outfit:'Clothes',scarf:'Scarves'}
  const dyes={species:'furColor',hat:'hatColor',outfit:'outfitColor',scarf:'scarfColor'}
  const colors=['none','fff9ed','d5ac7c','9f674f','555060','fe9989','ffb435','f3da86','8ec796','7dd8d2','7fafe4','be9ce1','ffabc3','e65366']
  show('wardrobe','My wardrobe',`
    <div class="dress">
    <div class="preview">
      <div class="photo"><img alt="Your outfit" id="outfit">${roundedButton('spin','Rotate',i('RotateCw',18))}${roundedButton('random','Random outfit',i('Shuffle',18))}</div>
      <label for="nickname">Name</label><input id="nickname" maxlength="24" value="${safe(prefs.name)}">
      <label for="goal">Study goal <small>(optional)</small></label><input id="goal" maxlength="80" value="${safe(prefs.goal)}" placeholder="Finish a chapter a day">
    </div>
    <div class="closet">${choices('tabs',tabs,tab)}
    <div id="colors" aria-label="Choose color"></div>
    <div class="pieces"></div></div>
    </div>
    <div class="row"><small id="styleName"></small>${button('saveLook',i('Check',18)+' Save to passport','green')}</div>`,'large')
  function preview(){
    $('#outfit').src=portrait(draft,false,angle)
    $('#styleName').textContent=catalog.species.find(k=>k.id===draft.species)?.label
    all('.pieces button').forEach(b=>b.classList.toggle('selected',b.dataset.value===draft[tab]))
    $('#colors').hidden=!dyes[tab]||draft[tab]==='none'
    all('#colors button').forEach(b=>b.classList.toggle('chosen',b.dataset.dye===(draft[dyes[tab]]||'none')))
  }
  function drawTab(){
    const stamp=++draw
    const list=catalog[tab],items=$('.pieces')
    $('#colors').innerHTML=colors.map(hex=>`<button aria-label="${hex==='none'?'Original color':'Color #'+hex}" title="${hex==='none'?'Original color':'#'+hex}" data-dye="${hex}" style="background:${hex==='none'?'#fff':'#'+hex}">${hex==='none'?'↺':''}</button>`).join('')
    all('#colors button').forEach(b=>b.onclick=()=>{draft[dyes[tab]]=b.dataset.dye;preview()})
    items.innerHTML=list.map(o=>`<button data-value="${o.id}"><span style="background:${o.color}"></span>${o.label}</button>`).join('')
    items.scrollTop=0
    const buttons=all('.pieces button')
    buttons.forEach(b=>b.onclick=()=>{
      if(draft[tab]!==b.dataset.value&&draft[dyes[tab]])draft[dyes[tab]]='none'
      draft[tab]=b.dataset.value;preview()
    })
    preview()
    let n=0
    function batch(){
      if(!items.isConnected||draw!==stamp)return
      for(let k=0;k<2&&n<list.length;n++,k++){
        const id=list[n].id
        const look={species:tab==='species'?id:draft.species,[tab]:id,hat:tab==='hat'?id:'none'}
        buttons[n].firstChild.outerHTML=id==='none'?'<strong>×</strong>':`<img alt="" src="${portrait(look,tab!=='outfit'&&tab!=='species',.035)}">`
      }
      if(n<list.length)requestAnimationFrame(batch)
    }
    requestAnimationFrame(batch)
  }
  drawTab()
  select('tabs',name=>{tab=name;drawTab()})
  $('#spin').onclick=()=>{angle+=Math.PI/2;preview()}
  $('#random').onclick=()=>{
    for(const key in catalog){const options=catalog[key];draft[key]=options[Math.floor(Math.random()*options.length)].id}
    for(const key of Object.values(dyes))if(draft[key])draft[key]='none'
    angle=.12;drawTab()
  }
  $('#saveLook').onclick=async()=>{
    const name=$('#nickname').value.trim(),goal=$('#goal').value.trim()
    if(!name)return notify('Choose a name first.')
    if(await change({look:draft,name,goal})){
      Object.assign(prefs,{look:draft,name,goal});save();close();notify('Your passport is updated!')
    }
  }
}
function studio(){
  let pose=prefs.pose||'full'
  const poses={full:'Full body',paws:'Paws',wave:'Wave',hug:'Hug',think:'Think',shy:'Shy',sleep:'Sleepy'}
  show('studio','Photo studio',`<div class="photo"><img id="snapshot" alt="Pose preview"></div>
    ${choices('poses',poses,pose)}${button('shutter',art('photo',26)+' Take passport photo','yellow full')}`)
  const preview=()=>$('#snapshot').src=portrait(self().look,false,.035,pose)
  select('poses',key=>{pose=key;preview()});preview()
  $('#shutter').onclick=async()=>{
    $('#snapshot').animate([{opacity:0},{opacity:1}],{duration:450})
    if(await change({pose})){prefs.pose=pose;save();profile(mine);notify('Passport photo saved')}
  }
}
function studyLinks(p){
  learning.mount(p.id,'study')
  daily.mount()
  const links=document.createElement('div')
  links.className='studyLinks'
  links.append($('#learningOpen'),$('#openDaily'))
  $('#panel header').after(links)
}
function studyMenu(){
  const p=self()
  if(p.study){
    show('study','Your study session',`<div class="summary"><h3>${safe(p.study.subject)}</h3><b id="sessionElapsed">${timer(elapsed(p))}</b><p>Focused at ${seatName(p)} · ${zones[p.zone][0]}</p></div>
      <div class="spotBar" id="librarySpot" hidden></div>
      ${button('keep',i('Play',18)+' Continue studying','green full')}
      ${button('stop',i('CircleStop',18)+' Finish session','full')}`)
    library.spotControls()
    studyLinks(p)
    $('#keep').onclick=close
    $('#stop').onclick=()=>request('stop')
    return
  }
  if(breakEnd){
    show('break','Time to stretch',`<p>Look away from the screen, drink some water and take a breath.</p>
      ${button('startAgain','Start another round','green full') }${button('walk','Walk around','full')}`)
    $('#startAgain').onclick=()=>{breakEnd=0;sync();studyMenu()}
    $('#walk').onclick=()=>{close();stand()};return
  }
  const session={...settings,focus:quiet()?'dnd':'focus'}
  const seats=world.seatList().map(s=>{
    const taken=s.occupant&&s.occupant.id!==mine
    const name=(s.area?s.area+' · ':'')+seatName(s)+(s.bench?' · Lounge':'')
    const detail=taken?' · '+s.occupant.name:s.neighbor&&s.neighbor.id!==mine?' · Beside '+s.neighbor.name:''
    return `<option value="${s.index}" ${s.selected?'selected':''} ${taken?'disabled':''}>${safe(name+detail)}</option>`
  }).join('')
  show('study','Let’s study',`
    <form id="session">
    <label for="subject">What are you studying?</label>
    <input id="subject" placeholder="e.g. Physics, chapter 3" maxlength="80" value="${safe(session.subject)}">
    <label for="seatChoice">Seat · ${zones[p.zone][0]}</label><select id="seatChoice">${seats}</select>
    <label>Activity</label>${choices('tool',{notebook:i('NotebookPen',19)+' Take notes',laptop:i('Laptop',19)+' Laptop'},session.tool)}
    <label>Clock</label>${choices('clock',{stopwatch:'Stopwatch',timer:'Timer',pomodoro:'Pomodoro'},session.mode)}
    <div id="lengths" class="row">
    <label>Focus minutes<input id="minutes" type="number" min="1" max="240" value="${session.minutes}" required></label>
    <label id="restLabel">Break minutes<input id="rest" type="number" min="1" max="60" value="${session.rest}" required></label>
    </div>
    <label>Interruptions</label>${choices('focus',{focus:i('Leaf',18)+' Focus',dnd:i('BellOff',16)+' Do Not Disturb'},session.focus)}
    <p id="modeText"></p>
    <button class="btn green full" id="start">${i('BookOpen')} Start studying</button>
    </form>`)
  studyLinks(p)
  function reflect(){
    $('#lengths').hidden=session.mode==='stopwatch'
    $('#restLabel').hidden=session.mode!=='pomodoro'
    $('#minutes').disabled=$('#lengths').hidden
    $('#rest').disabled=$('#restLabel').hidden
    $('#modeText').textContent=session.focus==='focus'?(p.zone==='auc2'?'Silent floor · Text chat and emotes stay available.':'Chat, voice and emotes stay available.'):'No voice or alerts. You can still open chat.'
  }
  select('clock',key=>{session.mode=key;reflect()})
  select('tool',key=>session.tool=key)
  select('focus',key=>{session.focus=key;reflect()});reflect()
  $('#session').onsubmit=async e=>{
    e.preventDefault()
    const submit=$('#start');submit.disabled=true
    const next=Number($('#seatChoice').value)
    if(!self().seat&&!world.findSeat()){submit.disabled=false;return notify('All seats are taken. Try the classroom.')}
    session.subject=$('#subject').value.trim()||(session.tool==='laptop'?'Laptop study':'Taking notes')
    if(session.mode!=='stopwatch')session.minutes=Number($('#minutes').value)
    if(session.mode==='pomodoro')session.rest=Number($('#rest').value)
    settings=session;localStorage.setItem('study.settings',JSON.stringify(settings))
    const ok=await begin(next)
    if(!ok)submit.disabled=false
  }
}
async function begin(index){
  breakEnd=0
  if(!self().seat||(index!=null&&self().seat!==self().zone+'-'+index)){
    const seat=world.findSeat(index)
    if(!seat){notify('That seat was just taken. Please choose another.');return false}
    if(!await request('place',seat))return false
  }
  if(settings.focus==='dnd')voice.stop()
  if(!await change(settings.focus==='dnd'?{mode:'dnd',voice:false}:{mode:'focus'}))return false
  const {subject,tool,mode,minutes}=settings
  if(!await request('study',{subject,tool,seconds:mode==='stopwatch'?0:minutes*60}))return false
  close();world.studyCamera()
  return true
}
function finished(study,seconds){
  const rest=settings.mode==='pomodoro'?settings.rest:5
  if(self().mode==='focus')change({mode:'open'})
  show('finish','Session complete!',`
    <div class="summary"><h3>${safe(study.subject)}</h3>
    <b>${seconds<60?seconds:Math.floor(seconds/60)}</b> ${seconds<60?'sec':'min'} focused</div>
    <div class="row rewards"><span>${i('Star',26,'#ffdb71')} +${Math.ceil(seconds/60)} ${Math.ceil(seconds/60)===1?'star':'stars'}</span><span>${i('Flame',26,'#ffb55d')} ${self().stats.streak} day streak</span></div>
    ${button('restNow',i('Coffee')+' Take a '+rest+' min break','green full')}
    <div class="row">${button('again','Keep going') }${button('walk','Walk around')}</div>`)
  world.reaction(mine,'cheer')
  $('#restNow').onclick=()=>{breakEnd=now()+rest*60000;close();sync()}
  $('#again').onclick=()=>{settings.focus=quiet()?'dnd':'focus';begin()}
  $('#walk').onclick=()=>{close();stand()}
}
addEventListener('keydown',e=>{
  if(e.key==='Escape'){close();return}
  if(!self()||dialog||e.repeat||e.target.matches('input,select,textarea')||e.metaKey||e.ctrlKey||e.altKey)return
  const action={KeyM:map,KeyL:()=>library.guide(),KeyC:wardrobe,KeyG:emotes,Space:studyMenu,Enter:chat}[e.code]
  if(action){e.preventDefault();action()}
})
async function boot(){
  if(online&&!sharedKey()){invitationScreen();return}
  if(online)$('#loading p').textContent='Opening our AUC study room…'
  if(invite){
    $('#loading p').textContent='Meeting your study partner…'
    if(firstVisit)Object.assign(prefs,{name:'Coco',look:buddyLook})
  }
  save()
  world=makeWorld($('#world'),{profile,sit,stand,label,effect,interact:a=>a.cargo?plot.interact(a):library.interact(a),busy:()=>!!dialog,
    send:position=>socket.volatile.emit('move',position),
    ready:()=>{ready=true;$('#loading').hidden=true}
  })
  hud()
  socket.connect()
  setInterval(updateClock,500)
}
boot().catch(err=>{
  console.error(err)
  $('#loading p').textContent='The world could not open. Try a browser with WebGL 2 and hardware acceleration enabled.'
})


