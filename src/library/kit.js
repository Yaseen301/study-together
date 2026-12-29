import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {group,texture} from '../models.js'

export {group}
export const C={
  ink:'#563b34',walnut:'#764331',brown:'#995737',oak:'#b97949',gold:'#e79f49',wheat:'#edc087',
  cream:'#fff1d1',milk:'#fffbed',tea:'#edb774',clay:'#cd7049',sand:'#e7c19a',stone:'#ebca9b',
  dark:'#283d43',iron:'#394a50',blue:'#466eba',sky:'#a3cbd9',teal:'#145760',jade:'#46887a',
  ivy:'#518352',sage:'#85ae58',light:'#bfd165',rose:'#f79783',red:'#b73d35',butter:'#ffd258',
  orange:'#ed6b28',pink:'#e7787c',turquoise:'#46adae',cobalt:'#29476c'
}
export const pi=Math.PI, tau=pi*2
export const sides=[-1,1]
export function rng(seed=87621){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}
const geometries={
  board:new T.BoxGeometry(1,1,1),
  bevel:new RoundedBoxGeometry(1,1,1,1,.094),
  puff:new RoundedBoxGeometry(1,1,1,1,.215),
  flat:new T.PlaneGeometry(1,1),
  disc:new T.CylinderGeometry(1,1,1,20),
  round:new T.SphereGeometry(1,12,8),
  bud:new T.SphereGeometry(1,7,5),
  vase:new T.CylinderGeometry(1,.72,1,14),
  leg:new T.CylinderGeometry(1,1,1,8),
  shade:new T.SphereGeometry(1,20,7,0,tau,0,pi/2),
  arch:new T.TorusGeometry(1,.117,5,22,pi),
  ring:new T.TorusGeometry(1,.09,6,22),
}
const matt=new T.MeshLambertMaterial()
const plain=new T.MeshBasicMaterial()
const mats=new Map()
const decals=new Map()

export function make(g,shape,x,y,z,w,h,d,c,lit=true,cast=true){
  const geo=typeof shape==='string'?geometries[shape]:shape
  const a=new T.Object3D()
  a.batch={geo,c,lit,cast}
  a.position.set(x,y,z)
  a.scale.set(w,h,d)
  g.add(a)
  return a
}
export function board(g,x,y,z,w,h,d,c,s=0,cast=true){
  return make(g,s===1?'bevel':s===2?'puff':'board',x,y,z,w,h,d,c,true,cast)
}
export function oval(g,x,y,z,w,h,d,c){
  return make(g,Math.max(w,h,d)>.245?'round':'bud',x,y,z,w,h,d,c)
}
export function round(g,x,y,z,r,h,c,shape='disc',cast=true){
  return make(g,shape,x,y,z,r,h,r,c,true,cast)
}
export function hoop(g,x,y,z,w,h,c,half=false){
  return make(g,half?'arch':'ring',x,y,z,w,h,w,c)
}
export function light(g,x,y,z,w,h,d,c='#fff5b7',shape='round'){
  return make(g,shape,x,y,z,w,h,d,c,false,false)
}
export function beam(g,a,b,r,c){
  const u=new T.Vector3(...a),v=new T.Vector3(...b)
  const line=round(g,(u.x+v.x)/2,(u.y+v.y)/2,(u.z+v.z)/2,r,u.distanceTo(v),c,'leg')
  line.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.sub(u).normalize())
  return line
}
function printed(name,w,h,draw,alpha=false){
  if(!decals.has(name)){
    const map=texture(w,h,draw)
    map.anisotropy=2
    decals.set(name,new T.MeshBasicMaterial({map,transparent:alpha,depthWrite:!alpha,
      side:T.FrontSide,forceSinglePass:true}))
  }
  return decals.get(name)
}
export function art(g,x,y,z,w,h,key,draw,res=512,alpha=false){
  const name=key+'-'+Math.round(100*w/h)
  const mat=printed(name,res,Math.max(32,Math.round(res*h/w)),draw,alpha)
  return make(g,'flat',x,y,z,w,h,1,mat,false,false)
}
export function mat(g,x,y,z,w,d,key,draw,res=512,alpha=false){
  const plane=art(g,x,y,z,w,d,key,draw,res,alpha)
  if(!alpha){
    const base=plane.batch.c
    if(!mats.has(base))mats.set(base,new T.MeshLambertMaterial({map:base.map,color:'#f2f8ff'}))
    plane.batch.c=mats.get(base)
  }
  plane.rotation.x=-pi/2
  return plane
}
export function badge(g,x,y,z,w,h,title,base=C.teal,fg=C.cream,serif=false){
  return art(g,x,y,z,w,h,'type-'+title+base+fg+serif,(c,W,H)=>{
    c.fillStyle=base;c.fillRect(0,0,W,H)
    c.fillStyle=fg
    c.textAlign='center';c.textBaseline='middle'
    c.font='bold '+H*.65+'px '+(serif?'Georgia,serif':'Fredoka,Arial')
    c.fillText(title,W/2,H*.527,W*.94)
  },w>4?768:w>1.8?384:192)
}
export function shadow(g,x,z,w,d,y=.014){
  return mat(g,x,y,z,w,d,'soft feet',(c,W,H)=>{
    c.scale(W,H)
    const fill=c.createRadialGradient(.5,.5,.07,.5,.5,.5)
    fill.addColorStop(0,'#83402660');fill.addColorStop(.58,'#79423240');fill.addColorStop(1,'#78412600')
    c.fillStyle=fill;c.fillRect(0,0,1,1)
  },96,true)
}
export function halo(g,x,y,z,w=1){
  return art(g,x,y,z,w,w,'sunny light',(c,W,H)=>{
    const fill=c.createRadialGradient(W/2,H/2,0,W/2,H/2,W/2)
    fill.addColorStop(0,'#fffabd99');fill.addColorStop(.52,'#ffd27744');fill.addColorStop(1,'#ffcf6800')
    c.fillStyle=fill;c.fillRect(0,0,W,H)
  },96,true)
}
// Repeated three-dimensional boards, plants, seats and bookcases use one
// draw per geometry and material. Only matrices and tints differ per copy.
export function batch(root) {
  const batches=new Map(),color=new T.Color()
  root.updateMatrixWorld(true)
  root.traverse(item=>{
    if(!item.batch)return
    const {geo,c,lit,cast}=item.batch
    const mat=c.isMaterial?c:lit?matt:plain
    const key=geo.id+'.'+mat.id+'.'+cast
    let b=batches.get(key)
    if(!b){b={geo,mat,cast,items:[]};batches.set(key,b)}
    b.items.push(item)
  })
  root.clear()
  for(const {geo,mat,cast,items} of batches.values()){
    const m=new T.InstancedMesh(geo,mat,items.length)
    m.castShadow=cast
    m.receiveShadow=!!mat.isMeshLambertMaterial
    items.forEach((it,i)=>{
      m.setMatrixAt(i,it.matrixWorld)
      if(!it.batch.c.isMaterial)m.setColorAt(i,color.set(it.batch.c))
    })
    m.computeBoundingSphere()
    root.add(m)
  }
  return root
}
export function archBlock(g,x,y,z,w,h,d,c) {
  const key='arc-'+[w,h,d].join('/')
  if(!mats.has(key)){
    const shape=new T.Shape()
    shape.moveTo(-w/2,h);shape.lineTo(w/2,h);shape.lineTo(w/2,0)
    shape.bezierCurveTo(w*.5,h*.34,w*.23,h*.62,0,h*.81)
    shape.bezierCurveTo(-w*.23,h*.62,-w*.5,h*.34,-w*.5,0)
    shape.lineTo(-w/2,h)
    mats.set(key,new T.ExtrudeGeometry(shape,{depth:d,curveSegments:8,bevelEnabled:false}))
  }
  return make(g,mats.get(key),x,y,z-d/2,1,1,1,c)
}
export function bookPile(g,x,y,z,count=2,theme=0){
  for(let i=0;i<count;i++){
    const p=group(g,x,y+.113*i,z,.15*Math.cos(i*4+theme))
    board(p,0,.063,0,.63,.113,.46,[C.red,C.jade,C.butter,C.blue][(theme+i)%4],1)
    board(p,.021,.063,.013,.6,.068,.45,C.cream)
    board(p,.19,.072,.248,.051,.064,.068,C.pink)
  }
}
export function mug(g,x,y,z,c=C.cream){
  round(g,x,y+.132,z,.126,.233,c,'vase')
  round(g,x,y+.249,z,.115,.013,C.brown)
  oval(g,x,y+.262,z,.054,.01,.068,C.cream)
  hoop(g,x+.128,y+.133,z,.077,.069,c)
  oval(g,x,y+.145,z+.119,.047,.039,.012,C.pink)
}
export function pot(g,x,y,z,s=1,flower=false,col=C.clay){
  const p=group(g,x,y,z)
  p.scale.setScalar(s)
  round(p,0,.244,0,.3,.487,col,'vase')
  round(p,0,.469,0,.322,.116,col)
  round(p,0,.529,0,.297,.024,C.brown)
  for(let i=0;i<9;i++){
    const leaf=group(p,0,.497,0,i*2.4)
    const a=.35+.09*Math.cos(i*4.7)
    oval(leaf,.18,a*.93,0,.123,a,.064,[C.ivy,C.sage,'#99bd54',C.jade][i%4]).rotation.z=-.24-.28*(i%3)
  }
  if(flower)for(let j=-1;j<=1;j++){
    const f=group(p,j*.252,1.18-.162*j*j,.137,j*.4)
    for(let i=0;i<5;i++){
      oval(f,.104*Math.cos(tau*i/5),.104*Math.sin(i*tau/5),0,.083,.086,.051,[C.pink,C.milk,C.gold][j+1])
    }
    oval(f,0,0,.061,.072,.072,.052,C.butter)
  }
}
export function palm(g,x,z,size=1) {
  const p=group(g,x,0,z)
  p.scale.setScalar(size)
  shadow(p,0,0,4,2.91)
  round(p,0,.24,0,.87,.46,C.oak)
  round(p,0,.4,0,.93,.18,C.wheat)
  round(p,0,.498,0,.806,.06,C.brown)
  for(let i=0;i<9;i++){
    const a=i*.719
    oval(p,Math.sin(a)*.54,.63,Math.cos(a)*.54,.28,.214,.28,i%2?C.sage:C.ivy)
    round(p,0,.36+i*.291,0,.21-i*.006,.325,i%2?'#a16639':'#ac7347','vase')
  }
  for(let j=0;j<10;j++){
    const a=group(p,0,2.87,0,2.4*j)
    const t=j%3,col=[C.jade,C.ivy,C.sage,C.light][j%4]
    for(let k=0;k<4;k++){
      const segment=oval(a,.285+k*.414, .1+t*.151+.23*Math.sin(k*1.17)-.078*k,0,.355,.092,.24-.036*k,col)
      segment.rotation.z=.525-k*.34
    }
    if(j%2===0)oval(a,.194,-.162,.03,.146,.185,.153,C.gold)
  }
}
export function lantern(g,x,y,z,small=false){
  const p=group(g,x,y,z)
  if(small)p.scale.setScalar(.81)
  round(p,0,.71,0,.026,.84,C.ink,'leg',false)
  round(p,0,1.11,0,.15,.07,C.ink,'disc',false)
  round(p,0,.011,0,.322,.78,'#b96838','vase',false)
  round(p,0,.379,0,.33,.057,'#8d482b','disc',false)
  round(p,0,-.359,0,.229,.034,C.ink,'disc',false)
  light(p,0,-.397,0,.204,.047,.204)
  for(let i=0;i<5;i++){
    const a=i*.503-1
    light(p,.291*Math.sin(a),.04,.291*Math.cos(a),.026,.057,.026,C.butter,'bud')
    if(i%2===0)light(p,.27*Math.sin(a),-.092,.27*Math.cos(a),.031,.034,.031,C.cream,'bud')
  }
  halo(p,0,-.29,.115,1.55)
}
export function dome(g,x,y,z,small){
  const p=group(g,x,y,z)
  if(small)p.scale.setScalar(.69)
  round(p,0,.92,0,.02,1.36,C.ink,'leg',false)
  round(p,0,.04,0,1.09,.533,C.cream,'shade',false)
  round(p,0,.05,0,1.095,.074,'#e0b48f','disc',false)
  light(p,0,.001,0,1.043,.029,1.043,'#fff6c1','disc')
  round(p,0,.569,0,.138,.12,C.oak,'disc',false)
  halo(p,0,-.06,.3,1.72)
}

