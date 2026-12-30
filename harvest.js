// Shared geometry for the placement ghost, path planner and authoritative solver.
// x/z are horizontal world coordinates. Positive yaw rotates local +X toward -Z.
export const limits={x:11,z:9}, site={x:0,z:-4}, spawn={x:0,z:4}
export const seats=[-7.8,-6.2].map(x=>({x,z:-6,yaw:0,bench:true}))
const part=(name,rarity,type,w,d,h,heavy,color)=>({name,rarity,type,w,d,h,heavy,color})
export const catalog={
  daisy:part('Buttercup bells','Common','flower',.7,.7,.85,false,'#ffc547'),
  rose:part('Peach post','Common','flower',.75,.75,.97,false,'#ff937f'),
  mint:part('Spearmint puff','Uncommon','shrub',1.05,1,1.12,false,'#76c996'),
  plum:part('Sugar plum','Rare','tree',1.7,1.65,2.6,true,'#d687ba'),
  moon:part('Moon lanterns','Very Rare','flower',.9,.9,1.33,false,'#85dfe1'),
  dawn:part('Dawnberry','Epic','shrub',1.22,1.22,1.47,false,'#c49cff'),
  comet:part('Comet pear','Ultra Rare','tree',1.82,1.82,3.1,true,'#7ecaff'),
  sun:part('Sunrise wish','Legendary','tree',1.95,1.95,3.6,true,'#ffcd55'),
  slab:part('Honey oak floor','Common','foundation',3,3,.1,true,'#dcaa73'),
  panel:part('Cinnamon wall','Common','wall',3,.18,2.3,true,'#efc185'),
  bay:part('Apricot window','Uncommon','window',3,.18,2.3,true,'#76bdc6'),
  gate:part('Welcome arch','Uncommon','door',3,.18,2.3,true,'#89c6ac'),
  tiles:part('Rose tile roof','Rare','roof',3,3,1,true,'#dd8068'),
  couch:part('Cloud sofa','Uncommon','sofa',2.45,1,1.22,true,'#88b4c9'),
  glow:part('Acorn lamp','Common','lamp',.58,.58,1.55,false,'#ffca6c'),
  table:part('Writer’s desk','Uncommon','desk',1.8,.84,1.08,true,'#b78559'),
  carpet:part('Petal rug','Common','rug',1.98,1.4,.04,false,'#e99c98'),
  log:part('Cedar beam','Common','beam',2.76,.34,.38,true,'#b7774e'),
}
export const plants=['daisy','rose','mint','plum','moon','dawn','comet','sun']
const kit=['slab','gate','panel','bay','panel','tiles','couch','glow','table','carpet','log']
export function prizes(dayNumber,roll){
  const index=[.28,.52,.75,.89,.96,.987,.998,1].findIndex(bound=>roll<bound)
  return [plants[index<0?0:index],kit[dayNumber%kit.length]]
}
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
export function handle(item,side){
  const r=(catalog[item.kind].w/2+.4)*side
  return {x:item.x+r*Math.cos(item.yaw),z:item.z-r*Math.sin(item.yaw)}
}
function rect(item){
  const {w,d}=catalog[item.kind]
  return {x:item.x,z:item.z,yaw:item.yaw,w,d}
}
function span(b,angle=0){
  return Math.abs(Math.cos(b.yaw-angle))*b.w+Math.abs(Math.sin(b.yaw-angle))*b.d
}
// Separating-axis test between two oriented rectangles.
function intersects(a,b){
  return [a.yaw,b.yaw,a.yaw+Math.PI/2,b.yaw+Math.PI/2].every(t=>
    Math.abs((a.x-b.x)*Math.cos(t)-(a.z-b.z)*Math.sin(t))<(span(a,t)+span(b,t))/2-.012)
}
const bench={x:-7,z:-6,w:3.6,d:1.32,yaw:0}
const trim=['wall','window','door']
function pieces(b){
  const r=rect(b)
  if(b.kind!=='gate')return [r]
  return [-1,1].map(side=>({...r,w:.4,x:r.x+side*1.3*Math.cos(r.yaw),z:r.z-side*1.3*Math.sin(r.yaw)}))
}
export function obstacles(items){
  return [bench,...items.filter(b=>b.placed&&!['slab','tiles','carpet'].includes(b.kind)).flatMap(pieces)]
    .map(b=>({x:b.x,z:b.z,w:span(b),d:span(b,Math.PI/2)}))
}
export function collision(a,items,moving=false){
  const box=rect(a)
  if(Math.abs(a.x)+span(box)/2>limits.x+.001||Math.abs(a.z)+span(box,Math.PI/2)/2>limits.z+.001)return 'Stay inside the fence.'
  if(intersects(box,bench))return 'Leave the bench clear.'
  const type=catalog[a.kind].type
  for(const b of items){
    if(!b.placed||b.id===a.id)continue
    const other=catalog[b.kind].type
    if(moving){
      // Roof sections travel on the overhead hoist to clear finished walls.
      if(type==='roof')continue
      if(['foundation','rug','roof'].includes(other))continue
      if(pieces(b).some(part=>intersects(box,part)))return 'Turn or walk around the obstacle.'
      continue
    }
    if(type!==other&&[type,other].some(t=>['foundation','roof','rug'].includes(t)))continue
    if(trim.includes(type)&&trim.includes(other)&&Math.abs(Math.sin(a.yaw-b.yaw))>.99){
      // Walls can meet at corners, but cannot cross in the middle.
      if(!intersects({...box,w:box.w-.22},{...rect(b),w:2.78}))continue
    }
    if(intersects(box,rect(b)))return 'This space is occupied.'
  }
  return ''
}
export function preview(item,items,snap=true){
  const type=catalog[item.kind].type
  const p={x:item.x,z:item.z,y:0,yaw:item.yaw}
  const architectural=trim.includes(type)||type==='foundation'||type==='roof'
  if(snap){
    p.yaw=Math.round(item.yaw/(Math.PI/2))*Math.PI/2
    const vertical=Math.abs(Math.sin(p.yaw))>.5
    for(const k of ['x','z']){
      const offset=site[k]+(trim.includes(type)&&vertical===(k==='x')?1.5:0)
      const size=architectural?3:.25
      p[k]=Math.round((p[k]-offset)/size)*size+offset
    }
  }
  const floor=items.find(b=>b.placed&&b.kind==='slab'&&Math.max(Math.abs(b.x-p.x),Math.abs(b.z-p.z))<=1.51)
  if(type==='roof')p.y=2.4
  else if(type!=='foundation'&&floor)p.y=.1
  let reason=collision({...item,...p},items)
  if(intersects(rect({...item,...p}),{...spawn,w:3.25,d:3.25,yaw:0}))reason='Move off the delivery mat.'
  if(type==='roof'&&(!floor||Math.hypot(floor.x-p.x,floor.z-p.z)>.25))reason='Center the roof over a foundation.'
  return {...p,valid:!reason,reason}
}
