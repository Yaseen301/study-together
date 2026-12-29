import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const materials = new Map(), geometries = new Map()
function geometry(key, make) {
  if (!geometries.has(key)) geometries.set(key,make())
  return geometries.get(key)
}
export function group(parent,x=0,y=0,z=0,yaw=0) {
  const g=new T.Group()
  g.position.set(x,y,z)
  g.rotation.y=yaw
  parent?.add(g)
  return g
}
export function mesh(parent,geo,c,x,y,z) {
  if (!c.isMaterial && !materials.has(c)) materials.set(c,new T.MeshStandardMaterial({color:c,roughness:.86}))
  const obj=new T.Mesh(geo,c.isMaterial?c:materials.get(c))
  obj.position.set(x,y,z)
  obj.castShadow=obj.receiveShadow=!obj.material.isMeshBasicMaterial
  parent.add(obj)
  return obj
}
export function box(g,x,y,z,w,h,d,c,r=.035) {
  return mesh(g,geometry([w,h,d,r].join('/'),()=>r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d)),c,x,y,z)
}
export function ball(g,x,y,z,a,b,d,c) {
  const m=mesh(g,geometry('ball',()=>new T.SphereGeometry(1,14,10)),c,x,y,z)
  m.scale.set(a,b,d)
  return m
}
export function cyl(g,x,y,z,rt,rb,h,c,n=24) {
  return mesh(g,geometry(['c',rt,rb,h,n].join('/'),()=>new T.CylinderGeometry(rt,rb,h,n)),c,x,y,z)
}
export function tube(g,points,r,c) {
  return mesh(g,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),Math.max(points.length*3,8),r,6,false),c,0,0,0)
}
export function texture(w,h,paint) {
  const canvas=document.createElement('canvas')
  canvas.width=w
  canvas.height=h
  paint(canvas.getContext('2d'),w,h)
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return tex
}
const soft=texture(128,128,ctx=>{
  const gradient=ctx.createRadialGradient(64,64,0,64,64,64)
  gradient.addColorStop(0,'white')
  gradient.addColorStop(.52,'rgba(255,255,255,.62)')
  gradient.addColorStop(1,'rgba(255,255,255,0)')
  ctx.fillStyle=gradient
  ctx.fillRect(0,0,128,128)
})
const shadowMaterials=new Map()
export function shade(g,x,y,z,w,d,opacity=.26) {
  if(!shadowMaterials.has(opacity)) shadowMaterials.set(opacity,new T.MeshBasicMaterial({map:soft,color:'#863b29',transparent:true,opacity,depthWrite:false}))
  const m=mesh(g,geometry('plane',()=>new T.PlaneGeometry()),shadowMaterials.get(opacity),x,y,z)
  m.rotation.x=-Math.PI/2
  m.scale.set(w,d,1)
  return m
}
const glowMat=new T.SpriteMaterial({map:soft,transparent:true,opacity:.5,depthWrite:false,blending:T.AdditiveBlending,color:'#ffcd78'})
export function glow(g,x,y,z,r) {
  const s=new T.Sprite(glowMat)
  g.add(s)
  s.position.set(x,y,z)
  s.scale.setScalar(r)
}
// Collapse opaque static furniture into a single vertex-colored mesh.
export function bake(root) {
  const parts=[], remove=[]
  root.updateMatrixWorld(true)
  root.traverse(m=>{
    if(!m.isMesh || !m.material.isMeshStandardMaterial || m.material.map) return
    const part=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone()
    part.applyMatrix4(m.matrixWorld)
    part.deleteAttribute('uv')
    const rgb=new Float32Array(part.attributes.position.count*3)
    for(let i=0;i<rgb.length;i+=3) m.material.color.toArray(rgb,i)
    part.setAttribute('color',new T.BufferAttribute(rgb,3))
    parts.push(part)
    remove.push(m)
  })
  remove.forEach(m=>m.removeFromParent())
  const baked=mesh(root,mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,roughness:.86}),0,0,0)
  parts.forEach(p=>p.dispose())
  return baked
}

