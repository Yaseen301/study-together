import * as T from 'three'
import { buildPlot } from './plot.js'
import { buildCafe } from './cafe'
import { buildGarden } from './garden'
import { makeAvatar } from './avatars'
import { group, shade } from './models'
import { navigation } from './walk'
import { studyTool } from './station'
import { surround } from './surround'
import { buildPlaza,buildRoom,buildClassroom } from './places'
import { buildStreet } from './street'
import { makeBackground } from './background'
import { buildLibrary } from './library/index.js'
import { inLibrary, planFor } from '../library.js'
const builders={plot:buildPlot,cafe:buildCafe,garden:buildGarden,room:buildRoom,classroom:buildClassroom,plaza:buildPlaza,street:buildStreet}

const point=new T.Vector3(), ground=new T.Plane(new T.Vector3(0,1,0),0)
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x))
const round=(x)=>Math.round(x*100)/100
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
function illuminate(scene,shadows) {
  const sun=new T.DirectionalLight('#fff0da',2.05)
  sun.position.set(-3,10,6)
  sun.castShadow=shadows
  Object.assign(sun.shadow.camera,{left:-9,right:9,top:9,bottom:-9,near:.1,far:31})
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.bias=-.00034
  sun.shadow.normalBias=.018
  sun.shadow.radius=3
  const fill=new T.DirectionalLight('#ffe8e2',.49)
  fill.position.set(6,5,-3)
  scene.add(new T.HemisphereLight('#fff6ea','#ffdcc7',1.88),sun,fill)
  return sun
}
function renderer(canvas) {
  const render=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'})
  render.setClearColor(0x000000,0)
  return render
}
let studio
// Reuse one small offscreen renderer for portraits and wardrobe thumbnails.
export function portrait(look,head=false,angle=.14,pose='') {
  if(!studio){
    const display=renderer(document.createElement('canvas'))
    display.setSize(224,224)
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.05,20)
    illuminate(scene,false)
    studio={display,scene,camera,cache:new Map()}
  }
  const {display,scene,camera,cache}=studio
  const key=JSON.stringify(look)+head+angle+pose
  if(cache.has(key))return cache.get(key)
  const model=makeAvatar(look)
  model.update(1.6,.1,{emote:pose||'portrait',elapsed:1.6,portrait:true})
  scene.add(model.root)
  model.root.rotation.y=angle
  const focus=head?1.1:.945
  camera.zoom=head?1.29:.91
  camera.position.set(0,focus+1.6,7)
  camera.lookAt(0,focus,0)
  camera.updateProjectionMatrix()
  display.render(scene,camera)
  const src=display.domElement.toDataURL('image/webp',.94)
  model.dispose()
  if(cache.size>120)cache.delete(cache.keys().next().value)
  cache.set(key,src)
  return src
}

export function makeWorld(canvas,actions) {
  const display=renderer(canvas)
  display.shadowMap.enabled=true
  display.shadowMap.type=T.PCFShadowMap
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,100)
  const sun=illuminate(scene,true)
  const background=makeBackground(display,scene,camera)
  const outdoors=surround()
  background.add(outdoors)
  const maps={}, people=new Map(), keys=new Set()
  let zone,map,nav,me,route=[],lastSend=0,angle=.444,zoom=1,scale=1,panX=0,panZ=0
  let press,scheduled=false,previous=0,clock=0,localMoving=false,following=false,hoverSeat=-1,hoverAction,nearby
  const touches=new Map()
  let pinch
  const cursor=new T.Raycaster(), mouse=new T.Vector2()
  const marker=new T.Mesh(new T.RingGeometry(.22,.27,32),new T.MeshBasicMaterial({color:0xfffaf1,transparent:true,opacity:.88}))
  marker.rotation.x=-Math.PI/2
  marker.visible=false
  scene.add(marker)
  const hints=[]
  const cue=document.createElement('button')
  cue.className='seat-hint hotspot'
  cue.hidden=true
  cue.onclick=()=>{if(nearby)actions.interact(nearby)}
  document.querySelector('#labels').append(cue)
  function setMap(name,arrival) {
    if(zone===name)return
    if(map){
      scene.remove(map.root)
      if(map.dynamic)scene.remove(map.dynamic)
      map.dispose?.()
    }
    zone=name
    const large=inLibrary(zone)
    map=large?buildLibrary(zone):(maps[zone]??=builders[zone]())
    outdoors.visible=!large&&zone!=='plot'
    if(map.dynamic)scene.add(map.dynamic)
    sun.position.set(-3,10,6).multiplyScalar(large?5:1)
    const r=large?28:zone==='plot'?16:9
    Object.assign(sun.shadow.camera,{left:-r,right:r,top:r,bottom:-r,far:large?110:31})
    sun.shadow.camera.updateProjectionMatrix()
    hoverAction=nearby=null;hoverSeat=-1;cue.hidden=true
    nav=navigation(map)
    background.add(map.root)
    marker.visible=false;route=[]
    hints.forEach(h=>h.remove());hints.length=0
    map.seats.forEach((seat,i)=>{
      const el=document.createElement('button')
      el.className='seat-hint'
      el.textContent='Sit'
      el.onclick=()=>actions.sit(i)
      document.querySelector('#labels').append(el);hints.push(el)
    })
    resetCamera(arrival)
  }
  function garden(items){
    if(maps.plot?.setItems(items)&&zone==='plot'){
      nav=navigation(map)
      background.invalidate()
      if(me&&!me.info.seat&&!nav.clear(me.info.x,me.info.z)){
        Object.assign(me.info,nav.nearest(me.info.x,me.info.z))
        actions.send({x:me.info.x,z:me.info.z,yaw:me.info.yaw})
      }
      clearWalk()
    }
  }
  function resetCamera(focus=me?.info) {
    zoom=1
    angle=map?.angle??(['street','classroom','plaza'].includes(zone)?.035:.455)
    panX=map?.limits?focus.x:0
    panZ=map?.limits?focus.z:0
    if(innerWidth>=720&&map?.limits&&['auc','auc3'].includes(zone)&&
      Math.abs(panX)<6&&panZ< -4&&panZ> -9){
      // Keep the reading-room lettering above the sofas in the opening view.
      zoom=.91
      panZ=Math.min(panZ,-8.95)
    }
    frame()
  }
  function arrival(name,roster,dest){
    const next=planFor(name)??(maps[name]??=builders[name]())
    const target=navigation(next)
    const visitors=roster.filter(p=>p.zone===name)
    const [x,z]=dest?[dest.x,dest.z]:next.start||[0,1.25]
    let best=target.nearest(x,z),space=0
    for(let n=0;n<96;n++){
      const r=Math.sqrt(n)*.53
      const point=target.nearest(x+Math.cos(n*2.4)*r,z+Math.sin(n*2.4)*r)
      const gap=Math.min(...visitors.map(p=>dist(p,point)))
      if(gap>space){best=point;space=gap}
      if(space>=1.37)break
    }
    return {zone:name,...best,yaw:next.angle??.43,seat:null}
  }
  function studyCamera(){
    if(!me)return
    const {x,z,yaw}=me.info
    angle=map.limits?yaw+.135:yaw>1?.998:.23
    zoom=map.limits?(innerWidth<720?1.44:1.66):innerWidth<720?1.53:1.57
    panX=x;panZ=z
    const neighbor=map.limits?map.seats[Number(me.info.seat.split('-')[1])^1]:map.seats.find(s=>s.yaw===yaw&&dist(s,me.info)>.1&&dist(s,me.info)<2)
    if(neighbor){
      panX=(panX+neighbor.x)/2
      panZ=(panZ+neighbor.z)/2
    }
    frame()
  }
  function frame(){
    following=false
    background.invalidate()
    const w=innerWidth,h=innerHeight,small=w<720
    const c=Math.cos(angle),s=Math.sin(angle)
    const width=13.5*Math.abs(c)+10.3*Math.abs(s)
    const height=(13.5*Math.abs(s)+10.3*Math.abs(c))*.616+4.9*.788
    const usable=h-(small?112:0)
    scale=Math.min((w-16)/width,Math.max(h*.048,usable/height))*zoom
    if(small)scale=Math.max(scale,Math.min(51,w*.115)*zoom)
    if(map?.limits)scale=Math.max(Math.min(w/9,40),Math.min(w/21,h/12.65))*zoom
    const y0=small?h*.5+8:h*.5
    camera.left=-w/2/scale;camera.right=-camera.left
    camera.top=y0/scale;camera.bottom=-(h-y0)/scale
    const focusY=zone==='garden'?1.05:1.44
    const radius=map?.limits?39:25
    camera.position.set(panX+radius*s,focusY+radius*.782,panZ+radius*c)
    camera.lookAt(panX,focusY,panZ)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }
  function panTo(x,z){
    camera.position.x+=x-panX
    camera.position.z+=z-panZ
    panX=x;panZ=z
    camera.updateMatrixWorld()
  }
  function follow(p,dt){
    // Ease only the distance beyond the safe area. Pulling all the way to
    // center at its edge caused a repeating jump, especially on long walks.
    const screen=project(p.x,.9,p.z)
    const w=innerWidth,h=innerHeight
    const mx=map.limits?w*.33:Math.min(65,w*.32)
    const my=map.limits?h*.36:Math.min(140,h*.35)
    // Keep a strip of tappable lawn below the avatar above the carry controls.
    const bottom=map.delivering?clamp(h*.86-205,h*.4,h*.56):h-my
    const dx=screen.x-clamp(screen.x,mx,w-mx)
    const dy=screen.y-clamp(screen.y,my,bottom)
    following=Math.abs(dx)+Math.abs(dy)>.08
    if(!following)return
    const k=(1-Math.exp(-dt*12))/scale
    const c=Math.cos(angle),s=Math.sin(angle)
    const x=panX+(dx*c+dy*s/.616)*k
    const z=panZ+(dy*c/.616-dx*s)*k
    const nx=map.limits?x:clamp(x,-6,6)
    const nz=map.limits?z:clamp(z,-4.25,4.25)
    if(nx===panX&&nz===panZ){following=false;return}
    panTo(nx,nz)
  }
  function resize(){
    display.setPixelRatio(Math.min(devicePixelRatio||1,1.65,2100/innerWidth,Math.sqrt(2600000/(innerWidth*innerHeight))))
    display.setSize(innerWidth,innerHeight,false)
    frame()
  }
  function zoomBy(delta) {
    zoom=clamp(zoom+delta,map?.limits ? .32 : .7,2.35)
    if(!map?.limits&&zoom<=1 && innerWidth>720)panX=panZ=0
    frame()
  }
  addEventListener('resize',resize)
  resize()
  function seatId(i){return zone+'-'+i}
  function occupied(i){
    return [...people.values()].find(b=>b.info.seat===seatId(i))
  }
  function bestSeat(){
    let best=Infinity,index=-1
    map.seats.forEach((s,i)=>{
      if(occupied(i))return
      const d=dist(me.info,s)-(occupied(i^1)?64:0)
      if(d<best){best=d;index=i}
    })
    return index
  }
  function seatList(){
    const best=me.info.seat?Number(me.info.seat.split('-')[1]):bestSeat()
    return map.seats.map((s,i)=>({
      index:i,zone,seat:seatId(i),selected:i===best,bench:s.bench,area:s.area,
      occupant:occupied(i)?.info,neighbor:occupied(i^1)?.info,
    }))
  }
  function findSeat(i=bestSeat()) {
    if(!map.seats[i]||occupied(i))return null
    return {...map.seats[i],seat:seatId(i),zone}
  }
  function standSpot() {
    const p=me.info
    return {...nav.nearest(p.x-Math.sin(p.yaw)*.79,p.z-Math.cos(p.yaw)*.76),yaw:angle,seat:null,zone}
  }
  function clearWalk(){
    route=[];keys.clear();marker.visible=false
  }
  function sync(players,id) {
    const self=players.find(p=>p.id===id)
    if(!self)return
    setMap(self.zone,self)
    for(const [key,b] of people){
      if(players.some(p=>p.id===key&&p.zone===zone))continue
      clearTimeout(b.typingTimeout)
      b.avatar.dispose();b.group.removeFromParent();b.tag.remove()
      people.delete(key)
    }
    for(const p of players){
      if(p.zone!==zone)continue
      let b=people.get(p.id)
      if(!b){
        const container=group(scene,p.x,0,p.z,p.yaw)
        b={group:container,tag:document.createElement('div'),shadow:shade(container,0,.065,0,1.54,1.07,.38),walk:0}
        b.tag.className='tag'
        document.querySelector('#labels').append(b.tag)
        b.tag.onclick=()=>actions.profile(p.id)
        people.set(p.id,b)
      }
      const teleported=b.info&&dist(b.info,p)>1.5
      if(!b.info||b.info.seat!==p.seat||b.info.zone!==p.zone||teleported){
        b.group.position.set(p.x,0,p.z);b.group.rotation.y=p.yaw
        if(p.id===id){
          clearWalk()
          if(map.limits)resetCamera(p)
        }
      }
      const signature=JSON.stringify(p.look)
      if(b.signature!==signature){
        b.avatar?.dispose()
        b.avatar=makeAvatar(p.look)
        b.group.add(b.avatar.root)
        b.signature=signature
      }
      b.bench=!!(p.seat&&map.seats[Number(p.seat.split('-')[1])]?.bench)
      b.avatar.root.position.y=p.seat?(b.bench?.6:.48):0
      b.shadow.visible=!p.seat
      if(b.info?.study?.tool!==p.study?.tool){
        if(b.prop)b.prop.root.removeFromParent()
        b.prop=p.study?studyTool(p.study.tool):null
        if(b.prop)b.group.add(b.prop.root)
        b.opened=p.id==='buddy'?clock-5:clock
      }
      b.info=p
      if(p.id!==id&&self.mode==='dnd')typing(p.id,false)
      if(p.id===id)me=b
    }
    refresh()
  }
  function refresh(){
    for(const b of people.values()){
      const content=actions.label(b.info)
      if(content!==b.html){
        const label=b.tag.querySelector('.bubble')
        if(label)label.outerHTML=content
        else b.tag.insertAdjacentHTML('afterbegin',content)
        b.html=content
      }
    }
  }
  function reaction(id,kind,target){
    const b=people.get(id)
    if(!b)return
    const partner=people.get(target)
    b.emote={kind,at:clock,target,x:b.info.x,z:b.info.z}
    if(partner && partner!==b && ['hug','dance','cheer','kiss','snuggle','highfive'].includes(kind)&&partner.info.mode!=='dnd'){
      partner.emote={kind,at:clock,target:id,reply:true,x:partner.info.x,z:partner.info.z}
    }
    const effect=document.createElement('div')
    effect.className='effect'
    effect.innerHTML=actions.effect(kind)
    b.tag.append(effect)
    setTimeout(()=>effect.remove(),2800)
  }
  function typing(id,active){
    const b=people.get(id)
    if(!b)return
    clearTimeout(b.typingTimeout)
    let dots=b.tag.querySelector('.typing')
    if(!active){dots?.remove();return}
    if(!dots){
      dots=document.createElement('span')
      dots.className='typing'
      dots.setAttribute('role','img')
      dots.setAttribute('aria-label',b.info.name+' is typing')
      dots.innerHTML='<i></i><i></i><i></i>'
      b.tag.append(dots)
    }
    // A missing stop packet must never leave a permanent bubble.
    b.typingTimeout=setTimeout(()=>dots.remove(),2800)
  }
  function say(id,text){
    typing(id,false)
    const tag=people.get(id)?.tag
    if(!tag)return
    tag.querySelector('.saying')?.remove()
    const span=document.createElement('div')
    span.className='saying';span.textContent=text.length>76?text.slice(0,75)+'…':text
    tag.append(span)
    setTimeout(()=>span.remove(),4700)
  }
  function move(event) {
    const b=people.get(event.id)
    if(!b||b===me)return
    Object.assign(b.info,event)
  }
  function project(x,y,z){
    point.set(x,y,z).project(camera)
    return {x:(point.x+1)*innerWidth*.5,y:(1-point.y)*innerHeight*.5}
  }
  function pointer(e){
    mouse.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2)
    cursor.setFromCamera(mouse,camera)
    for(const [id,b] of people) {
      const p=project(b.group.position.x,b.info.seat?1.435:.967,b.group.position.z)
      if(Math.hypot((p.x-e.clientX)*1.28,p.y-e.clientY)<scale*.86)return {id}
    }
    for(let i=0;i<map.seats.length;i++){
      const s=map.seats[i]
      const p=project(s.x,.71,s.z)
      if(Math.hypot(p.x-e.clientX,p.y-e.clientY)<scale*.69)return {index:i}
    }
    for(const action of map.actions||[]){
      if(action.disabled)continue
      const p=project(action.x,action.h,action.z)
      if(Math.hypot(p.x-e.clientX,(p.y-e.clientY)*1.14)<scale*action.r)return {action}
    }
    const dest=cursor.ray.intersectPlane(ground,point)
    if(!dest||Math.abs(dest.x)>(map.limits?.x??6.74)+.15||Math.abs(dest.z)>(map.limits?.z??5.11)+.15)return {}
    return {dest:{x:dest.x,z:dest.z}}
  }
  function walkTo(dest) {
    if(!me||me.info.seat)return
    if(map.limits&&dist(me.info,{x:panX,z:panZ})>innerWidth/scale*.46)resetCamera()
    route=nav.path(me.info,dest)
    if(route.length)marker.position.set(route.at(-1).x,.065,route.at(-1).z)
    marker.visible=route.length>0
    return marker.visible
  }
  function touchSpan(){
    const [a,b]=[...touches.values()]
    return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!me)return
    canvas.setPointerCapture(e.pointerId)
    touches.set(e.pointerId,e)
    if(touches.size>1){
      pinch={distance:Math.max(1,touchSpan()),zoom}
      press=null
      return
    }
    following=false
    press={x:e.clientX,y:e.clientY,panX,panZ,angle,rotate:e.button===2||e.shiftKey}
  })
  canvas.addEventListener('contextmenu',e=>e.preventDefault())
  // World taps are handled on pointerup. Suppress the compatibility click
  // that mobile browsers can otherwise send to the panel just opened.
  canvas.addEventListener('touchend',e=>{if(e.cancelable)e.preventDefault()},{passive:false})
  canvas.addEventListener('pointermove',e=>{
    if(!me)return
    if(touches.has(e.pointerId))touches.set(e.pointerId,e)
    if(pinch){
      if(touches.size>1)zoomBy(pinch.zoom*touchSpan()/pinch.distance-zoom)
      return
    }
    if(press){
      const dx=e.clientX-press.x,dy=e.clientY-press.y
      if(Math.hypot(dx,dy)>5)press.drag=true
      if(press.drag) {
        hoverSeat=-1;hoverAction=null
        if(press.rotate){
          angle=map.limits?press.angle-dx*.005:clamp(press.angle-dx*.005,.025,1.46)
          frame()
        }
        else{
          const limit=map.limits||{x:6,z:4.3}
          panTo(clamp(press.panX-(dx*Math.cos(angle)+dy/.616*Math.sin(angle))/scale,-limit.x,limit.x),
            clamp(press.panZ+(dx*Math.sin(angle)-dy/.616*Math.cos(angle))/scale,-limit.z,limit.z))
        }
      }
    } else{
      const hit=pointer(e)
      canvas.style.cursor=hit.id||hit.index!=null||hit.action?'pointer':hit.dest?'default':'grab'
      hoverSeat=hit.index??-1
      hoverAction=hit.action
    }
  })
  canvas.addEventListener('pointercancel',e=>{touches.delete(e.pointerId);press=null;pinch=null})
  canvas.addEventListener('pointerup',async e=>{
    touches.delete(e.pointerId)
    if(touches.size<2)pinch=null
    if(!press)return
    const ignore=press.drag||press.rotate
    press=null
    if(ignore||!me)return
    const {id,index,dest,action}=pointer(e)
    hoverSeat=-1;hoverAction=null
    if(id)return actions.profile(id)
    if(index!=null)return actions.sit(index)
    if(action)return actions.interact(action)
    if(dest){
      if(me.info.seat && !await actions.stand())return
      walkTo(dest)
    }
  })
  canvas.addEventListener('wheel',e=>{e.preventDefault();zoomBy(-Math.sign(e.deltaY)*.105)},{passive:false})
  const movement=['KeyW','KeyS','KeyA','KeyD','ArrowLeft','ArrowRight','ArrowDown','ArrowUp']
  addEventListener('keydown',e=>{
    if(!me||e.target.matches('input,textarea,select')||actions.busy())return
    if(e.code==='KeyE'&&!e.repeat)me.info.seat?actions.stand():actions.sit()
    if(e.code==='KeyF'&&!e.repeat&&nearby)actions.interact(nearby)
    if(!movement.includes(e.code))return
    e.preventDefault()
    if(me.info.seat){if(!e.repeat)actions.stand();return}
    route=[];marker.visible=false
    keys.add(e.code)
  })
  addEventListener('keyup',e=>keys.delete(e.code))
  addEventListener('blur',clearWalk)
  function step(dt){
    if(!me||me.info.seat){localMoving=following=false;return}
    const p=me.info,x=p.x,z=p.z,speed=dt*(map.limits?4.72:3.34)
    if(!actions.busy()){
      if(keys.size){
        const ax=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'))
        const az=Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp'))
        const dir=angle+Math.atan2(ax,az)
        if(ax||az){
          const nx=x+Math.sin(dir)*speed,nz=z+Math.cos(dir)*speed
          if(nav.clear(nx,z))p.x=nx
          if(nav.clear(p.x,nz))p.z=nz
        }
      } else if(route.length) {
        const dest=route[0],k=Math.min(1,speed/(dist(dest,p)||.00001))
        p.x+=(dest.x-x)*k;p.z+=(dest.z-z)*k
        if(k>=1)route.shift()
        marker.visible=!!route.length
      }
    }
    const moving=Math.hypot(p.x-x,p.z-z)>.00001
    if(moving)p.yaw=Math.atan2(p.x-x,p.z-z)
    if((moving||following)&&!press&&!pinch&&!actions.busy())follow(p,dt)
    if((moving&&clock-lastSend>.052)||(!moving&&localMoving)){
      actions.send({x:round(p.x),z:round(p.z),yaw:round(p.yaw)})
      lastSend=clock
    }
    localMoving=moving
  }
  function tick(ms) {
    requestAnimationFrame(tick)
    const active=keys.size||route.length||localMoving||following||press?.drag||pinch
    if(document.hidden||ms-previous<(actions.busy()?220:active?0:1000/46))return
    const dt=Math.min(.085,(ms-previous)/1000)
    clock=ms/1000;previous=ms
    step(dt)
    marker.scale.setScalar(1+Math.sin(clock*6)*.12)
    map?.update?.(clock,dt)
    const placed=[]
    for(const [id,b] of people)b.carry=map.carry?.(id,b.group.position)
    for(const [id,b] of people){
      const p=b.info,g=b.group
      const elapsed=clock-(b.emote?.at??0)
      if(elapsed>2.85)b.emote=null
      const carry=b.carry,kind=carry?undefined:b.emote?.kind, partner=people.get(b.emote?.target)
      let yaw=p.yaw,x=p.x,z=p.z
      if(carry)yaw=Math.atan2(carry.x-x,carry.z-z)
      // Only pose the rendered groups. Leave actual positions and paths untouched.
      const paired=partner && !carry && !partner.carry && !p.seat && !partner.info.seat &&
        partner.emote?.target===id && partner.emote.kind===kind && partner.info.mode!=='dnd' && p.mode!=='dnd' &&
        (kind==='hug' || (['kiss','snuggle','highfive'].includes(kind) && dist(p,partner.info)<2.65 &&
          dist(p,b.emote)<.08 && dist(partner.info,partner.emote)<.08))
      if(paired&&(kind==='snuggle'||kind==='kiss')){
        // Stage the pair side by side in the current camera, so both faces
        // are visible even when they started directly behind one another.
        const q=partner.info,c=Math.cos(angle),s=Math.sin(angle)
        const offset=(q.x-x)*c-(q.z-z)*s
        const side=Math.abs(offset)<.01?(b.emote.reply?-1:1):Math.sign(offset)
        const squeeze=Math.min(1,Math.max(0,(elapsed-.34)*2),Math.max(0,(2.6-elapsed)*2))
        const radius=kind==='kiss'?.62-.12*squeeze:.53
        yaw=angle+side*(kind==='kiss'?.83+.33*squeeze:.27)
        x=(x+q.x)/2-side*c*radius
        z=(z+q.z)/2+side*s*radius
      }else if(paired){
        const q=partner.info,a=Math.atan2(q.x-x,q.z-z)
        yaw=dist(q,p)<.01?(b.emote.reply?-1:1)*Math.PI/2:a
        const radius=kind==='highfive'?.66:.49
        x=(x+q.x)/2-Math.sin(yaw)*radius
        z=(z+q.z)/2-Math.cos(yaw)*radius
      }
      const k=1-Math.exp(-dt*(paired?5:13))
      const walking=!p.seat&&(b===me?localMoving:dist(paired?{x,z}:p,g.position)>.054)
      g.position.x+=(x-g.position.x)*k;g.position.z+=(z-g.position.z)*k
      g.rotation.y+=Math.atan2(Math.sin(yaw-g.rotation.y),Math.cos(yaw-g.rotation.y))*k
      b.avatar.update(clock,dt,{walking,seated:!!p.seat,studying:p.study?.tool,emote:kind||(carry?'paws':undefined),elapsed,paired,reply:b.emote?.reply})
      b.prop?.update(clock,clock-b.opened,b.bench)
      const pos=project(g.position.x,b.avatar.root.position.y+2.03,g.position.z)
      if(map.limits){
        point.set(g.position.x,b.avatar.root.position.y+1,g.position.z).project(camera)
        background.keepVisible(point,scale)
      }
      pos.y-=4
      pos.w=b.tag.offsetWidth
      pos.h=b.tag.offsetHeight
      pos.tag=b.tag
      placed.push(pos)
    }
    // Lift the farther bubble first, keeping its point above the right animal.
    placed.sort((a,b)=>b.y-a.y)
    for(let j=0;j<placed.length;j++){
      const pos=placed[j]
      for(let k=0;k<j;k++){
        const a=placed[k]
        if(Math.abs(a.x-pos.x)<(pos.w+a.w)/2+4&&pos.y>a.y-a.h-7&&pos.y-pos.h<a.y+7){
          pos.y=a.y-a.h-7
        }
      }
      pos.tag.style.transform='translate('+Math.round(pos.x)+'px,'+Math.round(pos.y)+'px) translate(-50%,-100%)'
    }
    hints.forEach((el,i)=>{
      const hidden=!me||hoverSeat===-1||(map.limits&&i!==hoverSeat)||!!occupied(i)||!!me.info.seat
      if(el.hidden!==hidden)el.hidden=hidden
      if(hidden)return
      const s=map.seats[i],p=project(s.x,1.35,s.z)
      el.style.transform='translate('+p.x+'px,'+p.y+'px) translate(-50%,-100%)'
    })
    if(map?.actions){
      if(hoverAction?.disabled||hoverAction?.cargo&&!map.actions.includes(hoverAction))hoverAction=null
      nearby=hoverAction||(!me.info.seat&&map.actions.filter(a=>!a.disabled&&dist(a,me.info)<a.r+1.55)
        .sort((a,b)=>dist(a,me.info)-dist(b,me.info))[0])
      if(nearby?.cargo&&!hoverAction)nearby=null
      if(cue.hidden!==!nearby)cue.hidden=!nearby
      if(nearby){
        const a=nearby,p=project(a.x,a.h+a.r*.7+.32,a.z)
        if(cue.textContent!==a.title)cue.textContent=a.title
        cue.style.transform='translate('+p.x+'px,'+p.y+'px) translate(-50%,-100%)'
      }
    }
    background.render()
    if(!scheduled&&me){scheduled=true;actions.ready()}
  }
  requestAnimationFrame(tick)
  return {garden,sync,refresh,move,reaction,typing,say,findSeat,seatList,standSpot,zoomBy,resetCamera,studyCamera,clearWalk,arrival,walkTo}
}


