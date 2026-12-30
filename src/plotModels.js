import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { group, texture, shade } from './models'
import { catalog, limits, site, spawn } from '../harvest.js'

// Build the meadow and small collectible models out of the same handful of
// shapes. Group the static parts by geometry, including petals and roof tiles.
const shapes = {
  ball:new T.SphereGeometry(1,10,7), bud:new T.SphereGeometry(1,7,5),
  board:new T.BoxGeometry(), soft:new RoundedBoxGeometry(1,1,1,1,.13),
  pot:new T.CylinderGeometry(1,.75,1,14), rod:new T.CylinderGeometry(1,1,1,12),
  shade:new T.CylinderGeometry(.55,1,1,16),
}
const clay = new T.MeshLambertMaterial()
const mix=(a,b,t)=>new T.Color(a).lerp(new T.Color(b),t)
const cream='#ffebbe', bark='#975534', honey='#d88f52', teal='#679f91', coral='#f7887f'
const tau=2*Math.PI
function sculpt(draw){
  const batches=new Map(),brush=new T.Object3D(),root=group()
  function dab(type,c,x,y,z,w,h,d,rz=0,ry=0,rx=0){
    brush.position.set(x,y,z)
    brush.rotation.set(rx,ry,rz,'YXZ')
    brush.scale.set(w,h,d)
    brush.updateMatrix()
    if(!batches.has(type))batches.set(type,[])
    batches.get(type).push([brush.matrix.clone(),new T.Color(c)])
  }
  const petal=(color,x,y,z,r,n=5)=>{
    for(let j=0;j<n;j++){
      const a=tau*j/n
      dab('bud',color,x+r*.6*Math.sin(a),y+r*.54*Math.cos(a),z-r*.25*Math.cos(a),
        r*.43,r*.52,r*.34,-a,0,-.4)
    }
    dab('bud',cream,x,y+.075*r,z+.19*r,r*.45,r*.45,r*.29)
    dab('bud','#f89f37',x,y+.18*r,z+.35*r,r*.35,r*.32,r*.27)
  }
  draw(dab,petal)
  for(const [type,parts] of batches){
    const batch=new T.InstancedMesh(shapes[type],clay,parts.length)
    for(const [i,[m,c]] of parts.entries()){
      batch.setMatrixAt(i,m)
      batch.setColorAt(i,c)
    }
    batch.castShadow=batch.receiveShadow=true
    root.add(batch)
  }
  return root
}

// All scattering uses a local stable seed. No replicated geometry or images
// are needed in the room state, just a kind and the server's transform.
function seeded(){
  let state=90381
  return ()=> (state=state*16807%2147483647)/2147483647
}
function meadow(ctx,res){
  const random=seeded()
  ctx.setTransform(res/32,0,0,res/32,res/2,res/2)
  function oval(x,z,w,h,c,r=0){
    ctx.fillStyle=c
    ctx.beginPath()
    ctx.ellipse(x,z,w,h,r,0,tau)
    ctx.fill()
  }
  function tile(x,z,w,d,r,c){
    ctx.fillStyle=c
    ctx.beginPath()
    ctx.roundRect(x-w/2,z-d/2,w,d,r)
    ctx.fill()
  }
  const mix=ctx.createRadialGradient(0,0,2,0,0,15)
  mix.addColorStop(0,'#c4dd86')
  mix.addColorStop(.64,'#b5d380')
  mix.addColorStop(1,'#83ad74')
  ctx.fillStyle=mix
  ctx.fillRect(-16,-16,32,32)
  for(let n=0;n<540;n++){
    const x=random()*32-16,z=random()*30-15
    const c=['#feefac25','#85ba7119','#5c9d7112'][n%3]
    for(let j=0;j<4;j++)oval(x+random(),z+random()*.8,.3+random(),.3+random()*.52,c)
  }
  // Weathered pavers leading to the study bench and the delivery pad.
  for(let j=0;j<21;j++){
    const x=j<6?Math.sin(j*.58)*.44:-1.96-(j-6)*.4-.42*Math.sin(j*.49)
    const z=j<6?9.5-j*.69:3.8-(j-6)*.62
    for(let k=-1;k<=0;k++){
      const w=.22+random()*.21,d=.21+random()*.106,a=(random()-.5)*.52
      const dx=x+k*.68+.28,dz=z-k*.13
      oval(dx,dz+.045,w+.027,d+.025,'#a29f64',a)
      oval(dx,dz,w,d,j%3?'#f4dea8':'#ebcb92',a)
      oval(dx-.084,dz-.087,w*.42,.03,'#fff0cf',a)
    }
  }
  for(let n=0;n<1800;n++){
    const x=random()*24-12,z=random()*20-10
    oval(x,z,.03+random()*.075,.025,n%2?'#759c5942':'#fff5b776',random()*.7)
    if(n%9===0){
      oval(x,z-.084,.035,.1,'#73944488',-.42)
      oval(x+.09,z-.065,.029,.074,'#63964877',.42)
    }
    if(n%20===0){
      for(let j=0;j<5;j++){
        const a=j*tau/5
        oval(x+.084*Math.cos(a),z+.084*Math.sin(a),.065,.054,n%3?'#fff8cf':'#ffc0aa',a)
      }
      oval(x,z,.054,.054,'#e49a3e')
    }
  }
  // Chalk outlines mark the first foundation and its adjoining snap points.
  ctx.save()
  ctx.translate(site.x,site.z)
  ctx.strokeStyle='#fff6c6d9'
  ctx.lineWidth=.055
  ctx.setLineDash([.18,.18])
  ctx.strokeRect(-1.5,-1.5,3,3)
  ctx.setLineDash([])
  for(const x of [-4.5,-1.5,1.5,4.5])for(const z of [-1.5,1.5]){
    ctx.strokeRect(x-.08,z-.08,.16,.16)
  }
  ctx.lineJoin='round'
  ctx.beginPath()
  ctx.moveTo(-.54,-.01);ctx.lineTo(0,-.49);ctx.lineTo(.54,-.01)
  ctx.moveTo(-.4,-.09);ctx.lineTo(-.4,.46);ctx.lineTo(-.11,.46)
  ctx.lineTo(-.11,.13);ctx.lineTo(.11,.13);ctx.lineTo(.11,.46)
  ctx.lineTo(.4,.46);ctx.lineTo(.4,-.09);ctx.stroke()
  ctx.restore()
  // A stitched gingham delivery mat. Its edge matches the keep-clear box.
  ctx.save()
  ctx.translate(spawn.x,spawn.z)
  tile(0,.05,3.34,3.35,.32,'#9d7757')
  tile(0,0,3.25,3.25,.3,'#ffedc6')
  ctx.clip()
  for(let j=-5;j<=5;j++){
    tile(j*.32,0,.16,3.25,0,'#dc695553')
    tile(0,j*.32,3.25,.16,0,'#dc695553')
  }
  tile(0,0,2.66,2.66,.21,'#fff1c8')
  ctx.strokeStyle='#ce8358';ctx.lineWidth=.034;ctx.setLineDash([.095,.064])
  ctx.stroke()
  tile(0,.08,1.21,.82,.084,'#eca167')
  tile(0,.08,.24,.82,.012,'#d66357')
  tile(0,-.27,1.39,.23,.05,'#cb7e53')
  for(const side of [-1,1]){
    oval(side*.213,-.49,.302,.194,'#da665a',side*-.49)
    oval(side*.238,-.485,.149,.08,'#ffe6b0',side*-.49)
  }
  oval(0,-.4,.14,.14,'#ef8271')
  ctx.restore()
}

export function landscape(){
  const root=group()
  const background=new T.Mesh(new T.PlaneGeometry(132,132),new T.MeshBasicMaterial({color:'#91b47a'}))
  background.rotation.x=-Math.PI/2
  background.position.y=-.04
  root.add(background)
  const lawn=new T.Mesh(new T.PlaneGeometry(32,32),new T.MeshBasicMaterial({map:texture(1536,1536,meadow)}))
  lawn.rotation.x=-Math.PI/2
  root.add(lawn)
  const random=seeded()
  const border=sculpt((dab,petal)=>{
    const leaves=['#68a771','#95ba5c','#90bc77','#75a880','#aecf6d']
    for(const side of [-1,1]){
      for(let j=-7;j<=7;j++){
        for(const horizontal of [false,true]){
          const x=horizontal?j*1.65:side*(limits.x+.39),z=horizontal?side*(limits.z+.4):j*1.35
          const a=horizontal?0:Math.PI/2,q=horizontal?1.67:1.37
          dab('soft',honey,x,.49,z,.18,1.02,.18)
          dab('soft',cream,x,.97,z,.23,.15,.23)
          if(j<7)for(const y of [.26,.64]){
            dab('board','#c88e54',x+(horizontal?q/2:0),y,z+(horizontal?0:q/2),q,.14,.09,0,a)
          }
          const u=x+(horizontal?0:1.38*side),v=z+(horizontal?1.44*side:0)
          for(let k=0;k<3;k++){
            const c=leaves[Math.floor(random()*5)]
            dab('ball',c,u+random()-.45,.42,v+random()-.45,.58+random()*.43,.43+random()*.43,.72)
          }
          if(j%2===0){
            // Set trees behind the front fence back far enough to see
            // decorations all the way up to the edge of the playable lawn.
            const front=horizontal&&side>0
            const h=front?1.3+random()*.5:2.42+1.57*random(),c=j===-4?'#ec9c9d':leaves[Math.floor(random()*4)]
            const depth=front?v+2.81:v
            dab('pot',bark,u,h*.36,depth,.17,.26+h*.66,.16)
            for(let k=0;k<6;k++){
              const t=k*tau/5
              const r=k===5?0:.76
              dab('ball',k===5?mix(c,cream,.26):c,u+r*Math.cos(t),k===5?h+.73:h,depth+r*Math.sin(t),1,1.12,.97)
            }
          }
          if(j%2!==0){
            const p=horizontal?x:x-.48*side,q=horizontal?z-.52*side:z
            for(let k=0;k<3;k++){
              const dx=p+random()*.5,dz=q+random()*.5,h=.24+random()*.2
              dab('rod','#679c4c',dx,h*.5,dz,.024,h,.024)
              petal([cream,coral,'#fee173'][k],dx,h,dz,.13)
            }
          }
        }
      }
    }
    // Two-person park bench with carved ends, book bag and copper rivets.
    for(const s of [-1,1]){
      for(const z of [-6.4,-5.6])dab('soft',bark,-7+s*1.44,.28,z,.16,.56,.17)
      dab('soft',bark,-7+s*1.39,.93,-6.48,.14,.99,.13)
      dab('soft',honey,-7+s*1.62,.8,-6.03,.17,.14,1.06)
      dab('soft',bark,-7+s*1.62,.69,-5.63,.11,.32,.11)
    }
    for(let j=-1;j<=1;j++){
      dab('soft',honey,-7,.55,-6+j*.339,3.32,.113,.32)
      dab('soft',j===0?'#e2a75e':honey,-7,1.054+j*.224,-6.407,3.34,.205,.12)
      for(const s of [-1,1])dab('bud',cream,-7+s*1.38,1.054+j*.224,-6.34,.044,.044,.024)
    }
  })
  root.add(border)
  shade(root,-7,.014,-6,5,2.5)
  return root
}

// Placing a writing desk turns the original study bench into an open-air
// reading nook, retaining its seat IDs, study tools and camera positions.
export function readingNook(){
  return sculpt((dab,petal)=>{
    for(const s of [-1,1]){
      dab('soft',bark,-7+s*1.65,1.6,-6.49,.124,3.2,.124)
      dab('soft',honey,-7+s*.8,.835,-5.45,1.33,.079,.65)
      dab('soft',bark,-7+s*1.41,.68,-5.41,.095,.29,.095)
      petal(coral,-7+s*1.66,2.86,-6.36,.24)
    }
    dab('soft',honey,-7,3.23,-6.39,3.85,.13,.2)
    for(let j=-5;j<=5;j++){
      const c=j%2?cream:teal
      dab('soft',c,-7+j*.33,3.3,-6.13,.334,.14,1.49,0,0,.24)
      dab('bud',c,-7+j*.33,3.06,-5.44,.168,.2,.063)
      dab('soft',[teal,coral,cream][(j+6)%3],-7+j*.133,1.52,-6.42,.108,.32+(j%2)*.093,.16)
    }
  })
}

function plant(kind,meta,dab,petal){
  const {w,h,color:c,type}=meta,r=w*.36
  const accent={moon:'#a4e5eb',sun:'#e9a739',comet:'#5f7ec1',dawn:'#9671ab',plum:'#c76a8a'}[kind]||'#d38156'
  const base=type==='tree'?.56:.31
  dab('pot',accent,0,base*.47,0,r,.94*base,r)
  dab('rod',cream,0,base*.83,0,r*1.054,.11*base,r*1.054)
  dab('rod',accent,0,base*.96,0,r*1.12,.14*base,r*1.12)
  dab('rod','#88513d',0,base*1.04,0,r*.92,.03,r*.92)
  if(type==='flower'){
    const green='#66a955'
    for(const side of [-1,0,1]){
      const x=side*w*.267,y=h-(side===0?.13:.27)
      dab('rod',green,x*.5,(y+base)/2,0,.027,Math.hypot(x,y-base),.027,-Math.atan2(x,y-base))
      if(side)dab('bud',green,x*.9,base+.122,.12,.074,.175,.054,side*-.93)
      if(kind==='moon'){
        dab('rod','#ba803e',x,y+.033,0,.056,.24,.056)
        dab('ball',c,x,y,0,.128,.14,.128)
        dab('ball',cream,x,y,.099,.066,.1,.056)
        dab('bud','#fcab47',x,y-.16,0,.041,.052,.041)
      }else if(kind==='rose'){
        for(const s of [-1,1])dab('ball',s===1?c:mix(c,cream,.22),x+s*.038,y,.02,.084,.117,.098,s*-.32)
      }else petal(c,x,y,side?0:.069,.128)
    }
    return
  }
  const tree=type==='tree',y=h-w*.48
  if(tree){
    dab('shade',bark,0,(y+base)/2,0,.135,y-base,.135)
    for(const s of [-1,1])dab('rod',honey,w*s*.105,y-.32,0,.058,w*.59,.058,s*-.76)
  }
  for(let j=0;j<7;j++){
    const a=j*tau/6,top=j===6
    const hue=mix(c,top?cream:'#886167',top?.32:.08*(j%3))
    dab('ball',hue,top?0:r*.69*Math.cos(a),y+(top?.2:0)*w,top?0:r*.66*Math.sin(a),
      w*.257,w*.28,w*.254)
    if(!top){
      const x=w*.48*Math.cos(a),z=w*.48*Math.sin(a),v=y+Math.sin(a*2)*w*.116
      if(kind==='comet'||kind==='sun'){
        dab('bud',kind==='sun'?'#ed874c':cream,x,v,z,w*.066,w*.101,w*.071)
        dab('bud',cream,x,v+w*.118,z,w*.027,w*.087,w*.02,.76)
      }else petal(kind==='plum'?'#ffabc1':kind==='dawn'?'#ffee87':cream,x,v,z,w*.095)
    }
  }
  if(kind==='sun'||kind==='comet'){
    // A miniature rising sun or a comet with two sweeping trails.
    const height=h-.14
    for(let j=0;j<8;j++){
      const a=j*tau/8
      dab('bud',cream,.27*Math.cos(a),height+.27*Math.sin(a),.17,.113,.043,.046,a)
    }
    dab('ball',kind==='sun'?'#ff9c29':'#7fcffd',0,height,.17,.195,.195,.189)
    dab('bud',cream,-.054,height+.058,.315,.048,.061,.038,-.51)
    if(kind==='comet')for(const s of [-1,1])dab('bud',cream,-.32,height-.19+s*.064,.13,.44,.039,.054,.46)
  }
}

function building(meta,dab,petal){
  const {type,w,d,h,color:c}=meta
  if(type==='foundation'){
    for(let j=-3;j<=3;j++){
      dab('soft',mix(c,cream,.14*(j%2)),0,h/2,j*d/7,w,h,d/7-.015)
      for(const s of [-1,1])dab('bud',bark,1.37*s,h,j*d/7,.026,.005,.026)
    }
  }else if(type==='beam'){
    dab('soft',c,0,h/2,0,w,h,d)
    for(const s of [-1,1]){
      dab('soft',cream,s*.98,h/2,0,.14,h+.027,d+.027)
      dab('bud',honey,s*w/2,h/2,0,.014,.14,.14)
    }
  }else if(type==='roof'){
    for(const side of [-1,1])for(let j=-5;j<=5;j++){
      for(let t=0;t<4;t++){
        dab('soft',mix(c,cream,(j%3)*.072),j*.273,.89-t*.213,side*(t*.38+.223),.286,.121,.553,0,0,side*.53)
      }
    }
    dab('soft',bark,0,.993,0,w+.17,.151,.23)
  }else{
    for(const s of [-1,1]){
      dab('soft',bark,0,s<0?.092:h-.09,0,w,.18,d+.02)
      dab('soft',honey,s*1.391,h/2,0,.196,h,d+.042)
    }
    if(type==='wall'){
      for(let j=-5;j<=5;j++)dab('soft',mix(c,cream,.09*(j%3)),j*.237,h/2,0,.235,h-.34,d)
    }else if(type==='window'){
      dab('soft',c,0,h/2,0,2.6,h-.33,d*.32)
      for(const s of [-1,1])dab('board',cream,.439*s,h/2,0,.086,h-.34,d*.86)
      for(const y of [.62,1.58])dab('board',cream,0,y,0,2.64,.087,d)
      dab('soft',honey,0,.47,0,2.79,.112,.335)
      for(let j=-2;j<=2;j++)petal(j%2?coral:cream,j*.504,.61,.18,.118)
    }else{
      for(const s of [-1,1]){
        dab('soft',c,s*1.19,h/2,0,.182,h-.24,d)
        dab('soft',c,s*1.085,h-.27,0,.18,.68,d*.79,-s*.753)
      }
      dab('soft',teal,0,h-.185,0,2.46,.13,d)
      petal(coral,0,h-.14,.14,.23)
    }
  }
}

function decor(meta,dab,petal){
  const {type,w,d,h,color:c}=meta
  if(type==='lamp'){
    dab('rod',bark,0,.061,0,.276,.12,.276)
    dab('rod',honey,0,.733,0,.054,1.347,.054)
    dab('ball',cream,0,1.23,0,.17,.198,.17)
    dab('shade',c,0,h-.21,0,.289,.35,.289)
    dab('bud',honey,0,h,0,.066,.084,.066)
  }else if(type==='rug'){
    for(const [r,y,color] of [[1,.011,c],[.9,.022,cream],[.875,.029,c]]){
      dab('ball',color,0,y,0,w/2*r,.01,d/2*r)
    }
    for(let j=0;j<8;j++){
      const a=j*tau/8
      dab('bud',cream,.33*Math.cos(a),h,.33*Math.sin(a),.193,.012,.105,0,-a)
    }
    dab('rod','#f1a553',0,h,0,.138,.014,.138)
  }else{
    for(const x of [-1,1])for(const z of [-1,1]){
      const desk=type==='desk'
      dab('soft',bark,x*(w/2-.158),desk?.413:.149,z*(d/2-.14),.119,desk?.821:.298,.119)
    }
    if(type==='sofa'){
      dab('soft',c,0,.349,0,w,.311,d)
      dab('soft',c,0,.827,-.354,w,.785,.29)
      for(const s of [-1,1]){
        dab('soft',c,s*1.116,.619,0,.223,.539,d)
        dab('soft',mix(c,cream,.22),s*.493,.521,.133,.989,.23,.736)
        dab('soft',s>0?cream:coral,s*.718,.862,-.081,.464,.47,.219,s*-.256)
      }
    }else{
      dab('soft',c,0,.868,0,w,.124,d)
      for(let j=0;j<2;j++)dab('soft',j?coral:teal,.546,.964+j*.068,0,.391,.067,.53,0,-.25+j*.26)
      for(const s of [-1,1])dab('soft',cream,s*.19-.206,.949,0,.352,.029,.49,-s*.049)
    }
  }
}
const models=new Map()
export function model(kind){
  if(!models.has(kind)){
    const meta=catalog[kind]
    const root=sculpt((dab,petal)=>{
      if(['flower','tree','shrub'].includes(meta.type))plant(kind,meta,dab,petal)
      else if(['desk','lamp','sofa','rug'].includes(meta.type))decor(meta,dab,petal)
      else building(meta,dab,petal)
    })
    models.set(kind,root)
  }
  return models.get(kind).clone()
}

export function recycle(root){
  root?.traverse(m=>{if(m.isInstancedMesh)m.dispose()})
  root?.removeFromParent()
}
