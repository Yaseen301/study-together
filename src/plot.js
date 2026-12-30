import * as T from 'three'
import { catalog, handle, preview, spawn, limits, seats, obstacles, plants, wrap } from '../harvest.js'
import { group, box, ball, shade } from './models'
import { landscape, model, readingNook, recycle } from './plotModels'
import './plot.css'

const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
const sides=[-1,1]
const color=side=>side<0?'#ff8d78':'#7bc5dc'
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const delivery=items=>items.find(item=>!item.stored&&!item.placed)
const plantAge=item=>Math.max(0,Math.floor((Date.now()-(item.plantedAt||item.placedAt||item.earnedAt||Date.now()))/86400000))
const growth=item=>plants.includes(item.kind)&&item.earnedAt ? Math.min(1,.7+.1*plantAge(item)) : 1
let snap=true

function handles(parent,meta){
  const grips=[]
  for(const side of sides){
    const pad=group(parent,side*(meta.w/2+.33),Math.min(.34,meta.h*.47),0)
    const tint=color(side)
    const extension=meta.w*.24+.35,depth=Math.min(.212,meta.d*.31)
    for(const z of [-depth,depth])box(pad,-side*extension/2,0,z,extension,.079,.082,'#935738')
    box(pad,0,0,0,.144,.142,depth*2+.13,tint,.064)
    const peg=group(pad,0,.21,0)
    ball(peg,0,0,0,.141,.151,.141,'#fff0c6')
    ball(peg,0,.037,.042,.105,.122,.101,tint)
    grips.push({side,pad,peg})
  }
  return grips
}

// Only the current delivery needs to redraw. Finished pieces use the same
// cached, painted scenery layer as the original maps, including sightlines.
export function buildPlot(){
  const root=landscape(),dynamic=group(),actions=[],built=new Map()
  const nook=readingNook()
  nook.visible=false
  root.add(nook)
  const ring=new T.Mesh(new T.RingGeometry(.94,1,36),new T.MeshBasicMaterial({
    transparent:true,depthWrite:false,color:'#fff4bc'
  }))
  ring.rotation.x=-Math.PI/2
  ring.visible=false
  dynamic.add(ring)
  const sparks=Array.from({length:9},(_,j)=>ball(dynamic,0,0,0,.048,.084,.048,['#fff7c3','#ff8f9a','#ffbe55'][j%3]))
  sparks.forEach(obj=>obj.visible=false)
  const faded=new T.MeshLambertMaterial({transparent:true,opacity:.38,depthWrite:false})
  const ghostMat=new T.MeshBasicMaterial({transparent:true,opacity:.31,depthWrite:false})
  const rim=new T.MeshBasicMaterial({transparent:true,opacity:.9,depthWrite:false})
  let cargo,body,shadow,ghost,grips,items=[],burst
  const map={root,dynamic,actions,seats,limits,obstacles:obstacles([]),angle:.22,start:[0,1.1],update,setItems,carry}
  const axis=new T.Vector3(1,0,0),grip=new T.Vector3(),paw=new T.Vector3()
  const straps=sides.map(side=>box(dynamic,0,0,0,1,.068,.068,color(side),.024))

  // Draw short elastic connections to the same two server-controlled handles
  // even while an object pivots or a partner briefly runs ahead.
  function carry(id,position){
    if(!cargo)return
    const index=sides.findIndex(side=>cargo.grabs[side]===id)
    if(index<0)return
    const strap=straps[index]
    grips[index].pad.getWorldPosition(grip)
    const a=Math.atan2(body.position.x-position.x,body.position.z-position.z)
    paw.set(position.x+.31*Math.sin(a),.86,position.z+.31*Math.cos(a))
    strap.scale.x=grip.distanceTo(paw)
    strap.position.lerpVectors(grip,paw,.5)
    strap.quaternion.setFromUnitVectors(axis,paw.sub(grip).normalize())
    strap.visible=strap.scale.x>.08
    return body.position
  }

  function install(item){
    const meta=catalog[item.kind],piece=model(item.kind)
    root.add(piece)
    piece.position.set(item.x,item.y,item.z)
    piece.rotation.y=item.yaw
    piece.scale.setScalar(growth(item))
    if(meta.type==='roof')piece.children.forEach(m=>m.material=faded)
    if(!['rug','foundation','roof'].includes(meta.type)){
      shade(piece,0,.019,0,meta.w*1.6,meta.d*1.69,.28)
    }
    piece.traverse(o=>o.layers.set(1))
    return piece
  }
  function start(item){
    const meta=catalog[item.kind]
    body=model(item.kind)
    body.position.set(item.x,item.y,item.z)
    body.rotation.set(0,item.yaw,item.tilt||0,'YXZ')
    grips=handles(body,meta)
    shadow=shade(dynamic,0,.031,0,meta.w*1.43,meta.d*1.52,.29)
    ghost=model(item.kind)
    ghost.children.forEach(m=>{m.instanceColor=null;m.material=ghostMat})
    for(const side of sides){
      box(ghost,side*meta.w/2,.019,0,.055,.035,meta.d+.065,rim,0)
      box(ghost,0,.019,side*meta.d/2,meta.w,.035,.055,rim,0)
    }
    dynamic.add(body,ghost)
    for(const side of sides){
      actions.push({cargo:item.id,side,title:side<0?'Coral handle':'Blue handle',r:.39,h:.52,...handle(item,side)})
    }
  }
  function setItems(next){
    items=next
    const installed=items.filter(item=>item.placed)
    const ids=new Set(installed.map(it=>it.id))
    let dirty=false
    for(const [id,entry] of built){
      if(ids.has(id))continue
      recycle(entry.piece)
      built.delete(id)
      dirty=true
    }
    for(const item of installed){
      const signature=[item.kind,item.x,item.y,item.z,item.yaw,growth(item)].join(',')
      const existing=built.get(item.id)
      if(existing?.signature===signature)continue
      if(existing)recycle(existing.piece)
      built.set(item.id,{piece:install(item),signature})
      if(cargo?.id===item.id&&!reduced())burst={item,age:0}
      dirty=true
    }
    if(dirty){
      map.obstacles=obstacles(items)
      nook.visible=installed.some(item=>item.kind==='table')
    }
    const incoming=delivery(items)
    if(cargo?.id!==incoming?.id){
      actions.length=0
      recycle(body);recycle(ghost);shadow?.removeFromParent()
      if(incoming)start(incoming)
    }
    cargo=incoming
    map.delivering=!!cargo
    return dirty
  }
  function update(clock,dt){
    straps.forEach(obj=>obj.visible=false)
    if(burst){
      const {item}=burst
      const t=Math.min(1,burst.age+=dt)
      ring.visible=t<1
      ring.position.set(item.x,item.y+.03,item.z)
      ring.scale.setScalar(.5+t*1.3)
      ring.material.opacity=1-t
      sparks.forEach((star,j)=>{
        const a=j*2.399+t*.67
        star.visible=t<1
        star.position.set(item.x+Math.cos(a)*(.44+t),item.y+.4+Math.sin(t*Math.PI)*(1+j%3*.54),item.z+Math.sin(a)*(.44+t))
        star.rotation.z=a+t*5
        star.scale.setScalar(.071*Math.sin(t*Math.PI))
      })
      if(t>=1)burst=null
    }
    if(!cargo)return
    const k=1-Math.exp(-dt*18)
    const {yaw,x,y,z,grabs,balance=1}=cargo
    for(const key of ['x','y','z'])body.position[key]+=(cargo[key]-body.position[key])*k
    body.rotation.y+=wrap(yaw-body.rotation.y)*k
    body.rotation.z+=((cargo.tilt||0)-body.rotation.z)*k
    body.rotation.x=reduced()?0:Math.sin(clock*12)*.095*(1-balance)
    shadow.position.set(x,.031,z)
    shadow.rotation.z=yaw
    const canJoin=Object.keys(grabs).length<(catalog[cargo.kind].heavy&&!cargo.assist?2:1)
    for(const {side,peg,pad} of grips){
      const free=canJoin&&!grabs[side]
      peg.visible=free
      peg.position.y=.29+(reduced()?0:Math.sin(clock*4+side)*.065)
      pad.scale.setScalar(free?1:1.2)
      const action=actions[side<0?0:1]
      Object.assign(action,handle(cargo,side),{h:y+pad.position.y+.17,disabled:!free})
    }
    ghost.visible=Object.keys(grabs).length>0
    if(ghost.visible){
      const place=preview(cargo,items,snap)
      ghost.position.set(place.x,place.y+.048,place.z)
      ghost.rotation.y=place.yaw
      rim.color.set(place.valid?'#3d966f':'#de503f')
      ghostMat.color.set(place.valid?'#b0ffe1':'#ff886c')
    }
  }
  return map
}

const hints={
  flower:'Place in the sunshine to watch the flowers open over three days.',
  tree:'The sapling grows to full height over three days.',
  shrub:'Once planted, the shrub fills out over three days.',
  foundation:'Line up with the chalk house. Add furniture or walls around the edge.',
  wall:'Snap to the edge of a foundation. Turn 90° to build a side wall.',
  window:'Set this at the edge of a foundation to let in the light.',
  door:'Leave the middle clear so you can carry furniture through.',
  roof:'Move over a foundation. The preview will rise above your room.',
  desk:'Place this to open the reading nook at the garden bench.',
  sofa:'Turn the narrow end towards the doorway to fit through.',
  beam:'Pair with a second beam to mark out a garden path.',
  lamp:'Set it by a doorway to welcome your study partner.',
  rug:'Roll it out over a foundation before adding your furniture.'
}
const tones={
  Common:'#f2e4cc',Uncommon:'#d2efd8',Rare:'#c7e5f4','Very Rare':'#b4e7e7',Epic:'#ded0fb',
  'Ultra Rare':'#e8beee',Legendary:'#ffda79'
}
function badge(meta,unknown=false){
  // Small ink stamps for the ledger, independent of WebGL and canvas size.
  const drawings={
    tree:'<path fill="#c5854f" d="M20 44l2-20h4l2 20z"/><path d="M23 34C2 32 2 22 9 17Q6 6 18 8Q25-1 32 9Q43 9 40 21Q49 33 23 34Z"/><path d="m17 17 2 3m12 2 3-3" />',
    shrub:'<path d="M24 37Q0 38 6 26Q2 17 15 16Q16 4 27 12Q39 7 39 22Q53 35 24 37Z"/><path d="M22 37 14 25m10 12 8-16" fill="none"/>',
    flower:'<path d="M23 43V19m-1 17q-11 0-13-8 13-2 13 8zm3 1q1-10 12-8-1 8-12 8z" fill="#79b573"/><path d="M18 10q6-13 12 0 14-1 8 9 9 11-7 10-9 8-13-1-14 4-9-9-6-10 9-9z"/><circle cx="24" cy="18" r="6" fill="#fff1c7"/>',
    foundation:'<path d="m4 22 20-10 20 10v6L24 38 4 28Z"/><path d="M4 22 24 32 44 22M10 19l20 10M17 16l20 10" fill="none"/>',
    wall:'<rect x="6" y="8" width="36" height="32" rx="3"/><path d="M15 8v32m9-32v32m9-32v32"/>',
    window:'<rect x="6" y="8" width="36" height="32" rx="3"/><path d="M24 8v32M6 23h36"/>',
    door:'<path d="M6 41V7h36v34h-7V24a11 11 0 0 0-22 0v17z"/>',
    roof:'<path d="M2 34 15 12h19l12 22Z"/><path d="M8 23h32M24 12v22m-5-22-6 22m16-22 6 22"/>',
    sofa:'<path d="M8 34V17q0-6 6-6h20q6 0 6 6v17Z"/><rect x="4" y="23" width="40" height="15" rx="5"/><path d="M11 38v3m26-3v3M12 24v14m24-14v14"/>',
    desk:'<path d="M7 38V18h34v20h-5V27H12v11Z"/><rect x="4" y="15" width="40" height="8" rx="3"/>',
    lamp:'<path d="M16 42h16m-8 0V18m-13 8h26L31 9H17Z"/>',
    rug:'<ellipse cx="24" cy="24" rx="21" ry="13"/><ellipse cx="24" cy="24" rx="16" ry="8" fill="#fff2ca"/>',
    beam:'<rect x="3" y="16" width="42" height="16" rx="4"/><path d="M12 16v16M36 16v16"/>'
  }
  return `<svg class="plotBadge" aria-hidden="true" viewBox="0 0 48 48" width="52" height="52" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" stroke="#84553d" fill="${meta.color}">${unknown?'<path d="M15 16Q15 6 25 6Q38 6 34 18Q32 22 28 24T24 31M24 39v.5" stroke-width="5" fill="none"/>':drawings[meta.type]}</svg>`
}
const tag=meta=>`<span class="plotRarity" style="background:${tones[meta.rarity]}">${meta.rarity}</span>`
const shortDate=item=>item.day?new Date(item.day+'T12:00:00').toLocaleDateString(undefined,
  {month:'short',day:'numeric',year:'numeric'}):'Welcome gift'
const getMeta=item=>catalog[item.kind]

export function makePlot({$,all,safe,button,i,show,close,notify,request,self,roster,travel,busy}){
  let items=[],cargo,pending=null,approaching,collapsed=false
  let itemCount=0
  const dock=document.createElement('aside')
  dock.id='plotDock'
  dock.setAttribute('aria-label','Shared garden controls')
  dock.hidden=true
  document.body.append(dock)
  const key=(id,label,title,style='')=>`<button class="btn ${style}" type="button" id="plot${id}" title="${title}" aria-label="${title}">${label}</button>`
  dock.innerHTML=`
    <div class="plotHead">
      ${key('Collection',i('Leaf',20,'#98c485')+'<span>Collection</span>','Garden collection')}
      <div id="plotState"><strong id="plotName"></strong> <small id="plotStatus"></small></div>
      ${key('Reset','Reset','Return this delivery to storage')}
      ${key('Minimize',i('Minus',18),'Collapse controls')}
    </div>
    <div id="plotBody">
      <div id="plotBalance"><small>Balance</small><progress max="100" aria-label="Carry balance"></progress><small></small></div>
      <div class="plotActions">
        ${key('GrabL','Coral','Grab the coral handle','coral')}
        ${key('GrabR','Blue','Grab the blue handle','blue')}
        ${key('Assist','Assist','Toggle assisted carry for one player')}
        ${key('Left','↶','Turn left 15° (J)')}
        ${key('Right','↷','Turn right 15° (L)')}
        ${key('Up','↑','Lift (I)')}
        ${key('Down','↓','Lower (K)')}
        ${key('Snap','Snap','Toggle snapping to the nearest grid point')}
        ${key('Release','Release','Release the item (R)')}
        ${key('Place','Place','Save this placement (P)','green')}
      </div>
      <small id="plotHint" role="status"></small>
    </div>`
  const control=name=>dock.querySelector('#plot'+name)
  dock.addEventListener('keydown',event=>{
    if(event.code==='Space'||event.key==='Enter')event.stopPropagation()
  })
  const owners=()=>Object.values(cargo?.grabs||{})
  const mine=()=>owners().includes(self()?.id)
  const shared=()=>cargo&&getMeta(cargo).heavy&&!cargo.assist
  const moving=()=>owners().length>=(shared()?2:1)
  const isHere=()=>self()?.zone==='plot'&&!self().study
  const message=(key,value)=>{
    const el=control(key)
    if(el.textContent!==value)el.textContent=value
  }
  function controls(){
    dock.hidden=!isHere()
    dock.classList.toggle('working',!!cargo&&!collapsed&&!dock.hidden)
    dock.classList.toggle('compact',!!cargo&&collapsed)
    if(dock.hidden)return
    for(const id of ['Reset','State','Minimize','Body'])control(id).hidden=!cargo
    if(!cargo)return
    const count=owners().length,held=mine(),ready=moving(),solo=!shared()
    const meta=getMeta(cargo),canAlter=!count||held
    const other=roster().find(person=>owners().includes(person.id)&&person.id!==self().id)
    message('Name',meta.name)
    message('Status',held?(ready?'Carrying':'Waiting for a friend'):ready?'In motion':shared()?'Two players':'Solo')
    control('Reset').disabled=!canAlter
    control('Body').hidden=collapsed
    if(collapsed)return
    for(const id of ['Left','Right','Up','Down','Snap','Place'])control(id).hidden=!held||!ready
    for(const side of sides){
      const b=control(side<0?'GrabL':'GrabR')
      b.hidden=held||ready
      b.disabled=!!cargo.grabs[side]
    }
    control('Assist').hidden=!canAlter||count>1
    control('Assist').setAttribute('aria-pressed',!!cargo.assist)
    control('Snap').setAttribute('aria-pressed',snap)
    control('Release').hidden=!held
    control('Balance').hidden=!ready
    const pct=Math.round(cargo.balance*100)
    const meter=control('Balance').querySelector('progress')
    if(meter.value!==pct)meter.value=pct
    meter.classList.toggle('shaky',pct<55)
    const lift=Math.round(cargo.lift*100)
    const degrees=Math.round(cargo.yaw*180/Math.PI)
    const digits=control('Balance').lastChild
    const label=pct+'% · lift '+lift+'% · '+degrees+'°'
    if(digits.textContent!==label)digits.textContent=label
    let hint
    if(approaching)hint='Walking to the handle…'
    else if(!count)hint=solo?'Choose a handle. Tap the ground to walk.':'Take opposite handles, or turn on Assist for solo carrying.'
    else if(!ready)hint=held?'Hold still while your partner grabs the other handle.':'Join '+(other?.name||'your partner')+' on the free handle.'
    else if(!held)hint='A delivery is underway. Follow along!'
    else{
      const dest=preview(cargo,items,snap)
      control('Place').disabled=!dest.valid||cargo.balance<.32
      hint=cargo.balance<.55?'Slow down together to regain balance.':dest.reason||
        (shared()?'Walk in step. Place when the outline is green.':'Tap to walk or use WASD. Place on green.')
    }
    message('Hint',hint)
  }
  const send=(op,data={})=>cargo&&request('cargo',{id:cargo.id,op,...data})
  const cancelApproach=()=>{clearInterval(approaching);approaching=null}
  async function grab(side){
    if(!cargo||!isHere())return
    if(cargo.grabs[side])return notify('That handle is already held.')
    if(mine()||moving())return notify('Release before switching handles.')
    const id=cargo.id
    cancelApproach()
    const end=handle(cargo,side)
    if(!self().seat&&distance(self(),end)<.64)return send('grab',{side})
    if(!await travel('plot',end,true))return
    const deadline=Date.now()+16000
    let since=0
    approaching=setInterval(()=>{
      const valid=isHere()&&!busy()&&!self().seat&&id===cargo?.id&&!cargo.grabs[side]&&!mine()&&!moving()
      if(!valid||Date.now()>deadline){
        cancelApproach()
        if(valid)notify('The path is blocked. Move closer or reset this delivery.')
        return controls()
      }
      // Give the last network movement packet time to reach the room before
      // requesting ownership. Never set or predict handle ownership locally.
      const gap=distance(self(),handle(cargo,side))
      if(gap<(cargo.assist?1.6:1.18)){
        since||=Date.now()
        if(gap<.25||Date.now()-since>370){
          cancelApproach()
          send('grab',{side})
          controls()
        }
      }else since=0
    },85)
    controls()
  }
  function interact(action){
    if(action.cargo!==cargo?.id)return
    if(mine())return notify('Use the controls below to place or release.')
    grab(action.side)
  }
  function minimize(){
    collapsed=!collapsed
    const toggle=control('Minimize')
    toggle.title=collapsed?'Expand controls':'Collapse controls'
    toggle.ariaLabel=toggle.title
    toggle.innerHTML=i(collapsed?'Plus':'Minus',18)
    controls()
  }
  const handlers={
    Collection:()=>collection(),Minimize:minimize,GrabL:()=>grab(-1),GrabR:()=>grab(1),
    Reset:async()=>{cancelApproach();if(await send('reset'))notify('Stored safely in your collection.')},
    Assist:()=>send('assist'),Release:()=>send('release'),
    Left:()=>send('rotate',{delta:1}),Right:()=>send('rotate',{delta:-1}),
    Up:()=>send('lift',{delta:1}),Down:()=>send('lift',{delta:-1}),
    Snap:()=>{snap=!snap;controls()},
    Place:()=>send('place',{snap}),
  }
  for(const [id,action] of Object.entries(handlers))control(id).onclick=action
  addEventListener('keydown',event=>{
    if(!cargo||!isHere()||busy()||event.repeat||event.ctrlKey||event.altKey||event.metaKey||
      event.target.matches('input,textarea,select,[contenteditable]'))return
    const key={KeyJ:'Left',KeyL:'Right',KeyI:'Up',KeyK:'Down',KeyP:'Place',KeyR:'Release'}[event.code]
    if(key&&mine()&&!control(key).hidden&&!control(key).disabled){
      event.preventDefault()
      event.stopImmediatePropagation()
      handlers[key]()
    }
  },true)


  async function dispatch(id){
    const item=items.find(b=>b.id===id)
    if(!item)return notify('Reopen the collection to see your latest items.')
    if(self().study)return notify('Finish your session before starting a delivery.')
    if(self().zone!=='plot'||self().seat){
      if(!await travel('plot',{x:spawn.x,z:spawn.z-2.2}))return
    }
    if(item.id!==cargo?.id){
      const result=await request('cargo',{op:'deliver',id})
      if(!result)return
    }
    close()
    if(collapsed)minimize()
  }
  const row=item=>{
    const meta=getMeta(item)
    const status=item.placed?'Placed':item.stored?'Stored':'In delivery'
    const disabled=self().study||cargo&&cargo.id!==item.id
    const age=growth(item)
    const bloom=plants.includes(item.kind)&&item.placed&&item.earnedAt?
      (age>=1?' · Fully grown':' · Growing, day '+(plantAge(item)+1)+' of 4'):''
    return `<article class="plotEntry">
      ${badge(meta)}
      <div><b>${meta.name}</b> ${tag(meta)}
        <small>${status} · ${shortDate(item)}${bloom} · ${meta.heavy?'Two players or Assist':'Light'}</small>
        ${item.earnedAt?`<p>${safe(item.achievement)}</p>`:''}
      </div>
      <button type="button" class="btn ${item.placed?'':'green'}" data-deliver="${safe(item.id)}"
        ${disabled?'disabled':''} title="${disabled?'Finish the current session or delivery first':safe(hints[meta.type])}">
        ${item.placed?'Move':item.stored?'Deliver':'Continue'}
      </button></article>`
  }
  function inventory(){
    const rewards=items.filter(item=>item.earnedAt).reverse(),starter=items.filter(item=>!item.earnedAt)
    const installed=items.filter(item=>item.placed)
    return `<div class="plotSummary">
      <strong>${installed.length} placed · ${items.filter(item=>item.stored).length} stored</strong>
      <p>${installed.some(item=>item.kind==='table')?'The reading nook is open at the study bench.':'Place a writer’s desk to open the reading nook at the study bench.'}</p>
      ${cargo?'<p>One delivery at a time. Finish it or use Reset to put it back.</p>':''}
      ${self().study?'<p>Finish your study session to start a delivery.</p>':''}
    </div>
    ${cargo?row(cargo):''}
    <h3>Daily discoveries</h3>
    ${rewards.length?rewards.filter(item=>cargo?.id!==item.id).map(row).join(''):'<p>Meet both daily targets to earn a plant and a piece for your home.</p>'}
    ${starter.length?'<h3>Practice kit</h3><p>Try carrying these together anytime. These gifts stay in your garden and don’t count as discoveries.</p>'+starter.filter(item=>cargo?.id!==item.id).map(row).join(''):''}`
  }
  function album(){
    const seen=new Set(items.filter(item=>item.earnedAt).map(item=>item.kind))
    return `<div class="plotSummary"><strong>${seen.size} of ${Object.keys(catalog).length} discovered</strong>
      <p>Each day you both reach your targets adds one surprise plant and one building or décor piece. Rarer plants are harder to find.</p></div>
      <div class="plotGrid">${Object.entries(catalog).map(([kind,meta])=>{
        const hidden=!seen.has(kind)
        return `<article class="${hidden?'undiscovered':''}" title="${hidden?'Keep studying together to find this item':hints[meta.type]}">
          ${badge(meta,hidden)}
          <b>${hidden?'Undiscovered':meta.name}</b> ${tag(meta)}
          <small>${hidden?meta.type:shortDate(items.find(item=>item.kind===kind&&item.earnedAt))}</small>
        </article>`
      }).join('')}</div>`
  }
  const guide=()=>`<div class="plotGuide">
    <h3>One short delivery</h3>
    <ol><li><b>Deliver</b> one item to the gingham mat. Choosing <b>Move</b> returns a placed item to the mat.</li>
    <li>Tap <b>Coral</b> or <b>Blue</b> to walk to a handle. Big items need a friend at the other end. <b>Assist</b> lets you carry one alone.</li>
    <li>Walk with WASD, arrows, or taps on the grass. Take small steps together. If it wobbles, let your partner catch up.</li>
    <li>Rotate with ↶ and ↷ (J / L). Lift or lower with ↑ and ↓ (I / K). Aim the narrow end through doors.</li>
    <li><b>Place</b> (P) on a green outline to save. <b>Release</b> (R) lets go. <b>Reset</b> stores a stuck item safely.</li></ol>
    <h3>Build your first home</h3>
    <p>Start on the chalk house above the delivery mat. With Snap on, a floor fits each square, and walls, windows and arches fit its edges. Rotate six times for a quarter turn. Carry a roof over a floor to fit it overhead. Turn Snap off for free placement.</p>
    <p>Add furniture and a rug. A placed writing desk opens a reading nook at the park bench. Earned plants grow over three days.</p>
    </div>`
  function collection(){
    show('collection','Our garden',`
      <div id="plotTabs" class="choices">
        <button type="button">Collection</button>
        <button type="button">Catalog</button>
        <button type="button">How to carry</button>
      </div>
      <section id="plotLedger"></section>`,'large')
    const tabs=all('#plotTabs button')
    function select(index){
      tabs.forEach((b,n)=>{
        b.classList.toggle('selected',index===n)
        b.setAttribute('aria-pressed',index===n)
      })
      $('#plotLedger').innerHTML=[inventory,album,guide][index]()
      all('[data-deliver]').forEach(b=>b.onclick=()=>dispatch(b.dataset.deliver))
    }
    tabs.forEach((b,n)=>b.onclick=()=>select(n))
    select(0)
  }
  const gift=document.createElement('button')
  gift.id='plotGift'
  gift.className='chip'
  gift.hidden=true
  gift.innerHTML=i('Sparkles',22,'#fff1bc')+' Open garden gifts'
  document.body.append(gift)
  gift.addEventListener('keydown',event=>{
    if(event.code==='Space'||event.key==='Enter')event.stopPropagation()
  })
  function reveal(rewards){
    pending=rewards
    sync(items)
  }
  gift.onclick=()=>{
    if(!pending?.length)return
    show('gardenGifts','You grew together!',`
      <section class="plotReveal"><strong>Both goals reached · ${shortDate(pending[0])}</strong>
        <p>${safe(pending[0].achievement)}</p>
        <div>${pending.map(item=>`<article>${badge(getMeta(item))}<b>${getMeta(item).name}</b>${tag(getMeta(item))}</article>`).join('')}</div>
        ${button('plotOpen','View collection','green full')}
      </section>`)
    $('#plotOpen').onclick=collection
    pending=null
    gift.hidden=true
  }
  function sync(next){
    const before=cargo
    const gainedItems=next.length!==itemCount
    itemCount=next.length
    items=next
    cargo=delivery(items)
    const replacement=before&&items.find(item=>item.id===before.id)
    if(!isHere()||before?.id!==cargo?.id)cancelApproach()
    if(before?.id!==cargo?.id&&collapsed)minimize()
    if(isHere()&&self().mode!=='dnd'&&before&&replacement){
      if(replacement.placed)notify(replacement.kind==='table'?'Reading nook open at the study bench!':getMeta(replacement).name+' placed!')
      else if(cargo&&!owners().length&&Object.keys(before.grabs).length)notify('Set down safely. Pick a handle to try again.')
    }
    if(pending&&!pending.every(gift=>items.some(item=>item.id===gift.id&&gift.earnedAt===item.earnedAt)))pending=null
    gift.hidden=!pending?.length||!self()||self().study||self().mode==='dnd'
    controls()
    if($('#plotLedger')&&(before?.id!==cargo?.id||gainedItems)){
      const tabs=all('#plotTabs button')
      const selected=tabs.findIndex(b=>b.classList.contains('selected'))
      if(selected===0||selected===1)tabs[selected].click()
    }
  }
  return {sync,interact,collection,reveal}
}
