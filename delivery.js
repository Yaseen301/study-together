import {catalog, handle, collision, preview, spawn, wrap} from './harvest.js'

export function pack(item){
  return Object.assign(item,{stored:true,placed:false,...spawn,y:0,yaw:0,tilt:0,grabs:{},assist:false,balance:1,lift:.65})
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const clamp=(v,r)=>Math.max(-r,Math.min(r,v))
const fail=error=>({ok:false,error})
function release(b){
  b.grabs={}
  b.balance=1
}
const held=b=>Object.values(b.grabs)
const ready=b=>held(b).length>=(catalog[b.kind].heavy&&!b.assist?2:1)
export function command(items,player,{op,id,side,delta,snap},motion){
  if(player.zone!=='plot'||player.seat||player.study)return fail('Stand up in Our Garden first.')
  const b=items.find(i=>i.id===id)
  if(!b)return fail('Choose an item you’ve discovered.')
  const owners=held(b),mine=owners.includes(player.id)
  if(op==='deliver'){
    if(items.some(i=>!i.stored&&!i.placed))return fail('Finish the current delivery first.')
    if(b.kind==='slab'&&b.placed&&items.some(i=>i.placed&&i.id!==id&&i.y>0&&distance(b,i)<2))
      return fail('Pack up the pieces on this foundation first.')
    pack(b).stored=false
    Object.assign(motion,body())
  }else if(b.placed||b.stored)return fail('Start a delivery first.')
  else if(op==='grab'){
    if(![-1,1].includes(side)||b.grabs[side]||mine||ready(b))return fail('Choose a free handle.')
    if(distance(handle(b,side),player)>(b.assist?3.8:1.4))return fail('Walk closer to that handle.')
    b.grabs[side]=player.id
    motion.turn=0
    motion.strain=0
    motion.angle=b.yaw
  }else if(owners.length&&!mine)return fail('Someone else is carrying this.')
  else if(op==='reset')pack(b)
  else if(op==='assist'){
    if(owners.length>1)return fail('Set it down before switching to solo assist.')
    b.assist=!b.assist
  }else if(!mine)return fail('Grab a handle first.')
  else if(op==='release')release(b)
  else if(!ready(b))return fail('Wait for the second handle or use assist.')
  else if(op==='place'){
    const dest=preview(b,items,snap!==false)
    if(!dest.valid)return fail(dest.reason)
    if(b.balance<.32)return fail('Slow down and let the item settle.')
    release(b)
    const {x,y,z,yaw}=dest
    Object.assign(b,{x,y,z,yaw,tilt:0,placed:true,assist:false})
  }else if(![-1,1].includes(delta))return fail('Choose one step.')
  else if(op==='lift')b.lift=Math.max(0,Math.min(1,b.lift+.18*delta))
  else if(op==='rotate')motion.turn=wrap(motion.turn+delta*Math.PI/12)
  else return fail('Unknown delivery action.')
  return {ok:true}
}

// Reduced rigid body: planar translation + yaw, vertical bounce and roll about
// the long axis of the grip pair. No renderer or floating-point client authority.
export const body=()=>({vx:0,vz:0,vy:0,spin:0,roll:0,angle:0,turn:0,strain:0})
export function step(b,items,players,m,dt){
  let left=players.get(b.grabs[-1])?.player,right=players.get(b.grabs[1])?.player
  if((!left&&b.grabs[-1])||(!right&&b.grabs[1]))release(b)
  const carry=ready(b)
  let lean=0
  const both=left&&right
  if(carry){
    const p=left||right,side=left?-1:1
    // A single carrier stays on their side of the object. With two, solve
    // spring constraints at both ends (mean force and relative torque).
    const angle=both?Math.atan2(left.z-right.z,right.x-left.x):m.angle
    const r=(catalog[b.kind].w/2+.4)*side
    const dx=(both?(left.x+right.x)/2:p.x-r*Math.cos(b.yaw))-b.x
    const dz=(both?(left.z+right.z)/2:p.z+r*Math.sin(b.yaw))-b.z
    const tension=both?distance(left,right)-2*Math.abs(r):0
    const error=wrap(angle+m.turn-b.yaw)
    const stress=b.assist?0:Math.max(0,Math.hypot(dx,dz)-.62,Math.abs(tension)*.86-.16)
    const stretch=both?distance(left,handle(b,-1))-distance(right,handle(b,1)):0
    lean=b.assist?0:clamp(stretch*.24+error*.12+tension*.16,.48)
    b.balance=Math.max(0,1-stress*.56)
    m.strain=stress>1.56?m.strain+dt:Math.max(0,m.strain-2*dt)
    if(m.strain>.52)release(b)
    const stiffness=b.assist?115:82
    m.vx=clamp(m.vx+(stiffness*dx-14*m.vx)*dt,6)
    m.vz=clamp(m.vz+(stiffness*dz-14*m.vz)*dt,6)
    m.spin=clamp(m.spin+(error*83-13*m.spin)*dt,5)
  }else{
    m.vx*=Math.exp(-dt*8)
    m.vz*=Math.exp(-dt*8)
    m.spin*=Math.exp(-dt*9)
    if((left||right)&&held(b).length&&distance(left||right,handle(b,left?-1:1))>2)release(b)
  }
  const gravity=14
  m.vy+=dt*((carry?gravity+(b.lift-b.y)*130-m.vy*18:0)-gravity)
  b.y+=m.vy*dt
  if(b.y<=0){b.y=0;m.vy=m.vy<-.6?-m.vy*.21:0}
  m.roll+=((lean-b.tilt)*92-m.roll*10)*dt
  b.tilt=clamp(b.tilt+m.roll*dt,Math.min(.48,b.y*2/catalog[b.kind].w))
  for(const [axis,v] of [['yaw','spin'],['x','vx'],['z','vz']]){
    const old=b[axis]
    b[axis]+=dt*m[v]
    if(collision(b,items,true)){
      b[axis]=old
      m[v]*=-.22
      m.roll+=m[v]*.45
    }
  }
  b.yaw=wrap(b.yaw)
  return held(b).length>0||b.y>0||Math.abs(m.vx)+Math.abs(m.vz)+Math.abs(m.spin)+Math.abs(m.vy)>.01
}
