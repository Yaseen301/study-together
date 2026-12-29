import * as T from 'three'
import { group, mesh, box, tube, shade, glow, texture, bake } from './models.js'

const pi = Math.PI, tau = pi*2
const ink = '#774636', oak = '#b77350', honey = '#d89b66', sand = '#ecc293'
const cream = '#fff4d9', milk = '#fffcf0', blush = '#ffaaa1', red = '#d56253'
const mint = '#78b4a0', sage = '#94b865', teal = '#45796b', gold = '#fbbb4f'
const lavender = '#b39cce', blue = '#77a3bc'
const spectrum = [mint, blush, cream, gold, red, blue, lavender]
const sides = [-1,1]
const unit = new T.SphereGeometry(1,12,8)
const small = new T.SphereGeometry(1,7,5)
const rod = new T.CylinderGeometry(1,1,1,14)
const taper = new T.CylinderGeometry(.61,1,1,20)
const hoop = new T.TorusGeometry(1,.15,6,16)
const light = new T.MeshBasicMaterial({color:'#fff4ae'})
function oval(g,x,y,z,w,h,d,c) {
  const obj = mesh(g,Math.max(w,h,d)>.19 ? unit:small,c,x,y,z)
  obj.scale.set(w,h,d)
  return obj
}
function round(g,x,y,z,r,h,c,geo=rod) {
  const obj = mesh(g,geo,c,x,y,z)
  obj.scale.set(r,h,r)
  return obj
}
function picture(g,x,y,z,w,h,draw) {
  const tex = texture(768,Math.round(768*h/w),draw)
  return mesh(g,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex}),x,y,z)
}

// Instance each shape once per world. Rounded boards of different sizes stay
// separate shapes, while every blossom and book spine shares a buffer.
function instance(root) {
  const batches = new Map()
  root.updateMatrixWorld()
  root.traverse(m => {
    if (!m.isMesh || !m.material.isMeshStandardMaterial || m.material.map) return
    const batch = batches.get(m.geometry) ?? []
    batch.push(m)
    batches.set(m.geometry,batch)
  })
  const mat = new T.MeshLambertMaterial()
  for (const [geo,items] of batches) {
    if(items.length<4)continue
    const batch = new T.InstancedMesh(geo,mat,items.length)
    batch.castShadow = batch.receiveShadow = true
    items.forEach((item,i) => {
      batch.setMatrixAt(i,item.matrixWorld)
      batch.setColorAt(i,item.material.color)
      item.removeFromParent()
    })
    root.add(batch)
  }
  // Single-use woodwork and mouldings can share a vertex-coloured draw.
  bake(root)
}
function scene(name) {
  const root=group(), seats=[], obstacles=[]
  root.name=name
  const block=(x,z,w,d) => obstacles.push({x,z,w,d})
  function done() {
    instance(root)
    return {root,seats,obstacles}
  }
  return {root,seats,obstacles,block,done}
}

function flower(g,x,y,z,r,c) {
  for (let i=0; i<5; i++) {
    const a=i*tau/5
    oval(g,x+r*Math.sin(a),y+.91*r*Math.cos(a),z-.4*r*Math.cos(a),
      .81*r,.84*r,.59*r,c)
  }
  oval(g,x,y+.13*r,z+.61*r,.75*r,.75*r,.65*r,gold)
}
function plant(g,x,y,z,s=1,c=oak,bloom=false) {
  const p=group(g,x,y,z)
  p.scale.setScalar(s)
  round(p,0,.24,0,.31,.48,c,taper).rotation.x=pi
  round(p,0,.447,0,.335,.116,c)
  round(p,0,.512,0,.293,.015,ink)
  for(let i=0;i<10;i++){
    const b=group(p,0,.44,0,i*2.4)
    const h=.335+.099*Math.cos(i*3)
    oval(b,.167,h*.86,0,.125,h,.069,[sage,'#629461','#adc85f'][i%3]).rotation.z=-.42-(i%3)*.271
  }
  if (bloom) for(let i=-1;i<=1;i++)flower(p,i*.242,1.093-.137*i*i,.123,.114,[red,cream,blush][i+1])
}
function vine(g,x,y,z,s=1) {
  for(let i=0;i<9;i++){
    const a = i*.73
    oval(g,x+s*(.12*Math.sin(a)+.068*(-1)**i),y-i*.139*s,z+.006*i,
      .102*s,.143*s,.048*s,[teal,sage,'#a1c567'][i%3]).rotation.z=(-1)**i*.81
  }
}
function books(g,x,y,z,n=3) {
  for (let i=0;i<n;i++){
    const b=group(g,x,y+i*.126,z,[.16,-.1,.041,-.25][i%4])
    box(b,0,.065,0,.625,.123,.452,[red,mint,gold,lavender][i%4],.021)
    box(b,.022,.066,.009,.587,.072,.452,cream,.01)
  }
}
function shelf(space,x,z,yaw,levels=2) {
  const p=group(space.root,x,0,z,yaw)
  const h=.165+levels*.66
  space.block(x,z,yaw ? .814:2.46,yaw ? 2.46:.814)
  shade(p,0,.01,0,3,1.31,.28)
  box(p,0,h/2,-.319,2.41,h,.16,ink)
  for(const i of sides)box(p,i*1.193,h/2,0,.137,h,.725,oak)
  for(let i=0;i<=levels;i++)box(p,0,.166+i*.66,0,2.5,.145,.82,honey)
  for(let i=0;i<levels;i++)for(let j=0;j<12;j++) {
    const h=.323+.132*Math.sin(1.83*i+j*2.41)**2
    const x=.183*(j-5.5)
    box(p,x,.23+i*.66+h/2,.025,.166,h,.446,spectrum[(j+i*3)%7],.014)
    box(p,x,.356+i*.66,.253,.12,.032,.013,cream,0)
  }
  plant(p,-.695,h+.074,.08,.883,cream,true)
  books(p,.581,h+.074,.02)
  return p
}
function tea(g,x,y,z,c) {
  round(g,x,y+.111,z,.123,.221,c)
  round(g,x,y+.221,z,.103,.01,ink)
  oval(g,x-.021,y+.228,z,.049,.006,.027,sand)
  mesh(g,hoop,c,x+.128,y+.122,z).scale.set(.086,.072,.118)
}
function clock(g,x,y,z) {
  round(g,x,y,z,.449,.133,ink).rotation.x=pi/2
  round(g,x,y,z+.073,.388,.086,cream).rotation.x=pi/2
  for(let i=0;i<12;i++) {
    const a=i*tau/12
    box(g,x+.325*Math.sin(a),y+.325*Math.cos(a),z+.13,.023,.054,.017,oak,0).rotation.z=-a
  }
  const minute=group(g,x,y,z+.147), hour=group(g,x,y,z+.153)
  minute.userData.animated=hour.userData.animated=true
  const hand=new T.MeshLambertMaterial({color:ink})
  box(minute,0,.133,0,.036,.293,.026,hand)
  box(hour,0,.096,0,.041,.232,.027,hand)
  oval(g,x,y,z+.17,.041,.041,.02,red)
  let lastMinute
  function tick() {
    const current=Math.floor(Date.now()/60000)
    if(current===lastMinute)return
    lastMinute=current
    const now=new Date()
    minute.rotation.z=-tau*now.getMinutes()/60
    hour.rotation.z=-tau*(now.getHours()+now.getMinutes()/60)/12
  }
  tick()
  return tick
}
function strand(g,x,w,y,z,n=12,flags=false) {
  const at=t=>[x+w*t,y-.427*Math.sin(t*pi),z]
  tube(g,Array.from({length:15},(_,i)=>at(i/14)),.017,ink)
  for(let i=0;i<n;i++) {
    const [px,py]=at((i+.5)/n)
    if(flags) {
      const f=group(g,px,py,z)
      f.rotation.z=-.22*Math.cos(pi*(i+.5)/n)
      mesh(f,new T.ConeGeometry(.275,.453,3),spectrum[i%7],0,-.216,0).rotation.x=pi
    } else {
      round(g,px,py-.05,z,.043,.13,oak)
      oval(g,px,py-.164,z,.087,.111,.087,light)
      glow(g,px,py-.16,z,.58)
    }
  }
}
function floor(g,stone=false) {
  box(g,0,-.498,0,13.31,.666,10.02,stone ? '#bb856e':ink,.285)
  box(g,0,-.301,0,13.5,.273,10.187,stone ? '#f0b99d':oak,.132)
  box(g,0,-.155,0,13.35,.194,10.064,stone ? '#c09781':honey,.062)
  const colors=stone ? ['#dfd4c6','#d3c8bd','#e8dfd0','#cfc8c4','#ded4c8'] :
    ['#edc08c','#f0c696','#f3c694','#edba84','#efbe8f']
  for(let j=0;j<16;j++) {
    const z=(j-7.5)*.62
    const count = stone ? 12:4, span = 13.16/count
    for(let i=0;i<count+j%2;i++){
      const half = j%2 && (i===0 || i===count)
      const x = half ? Math.sign(i-.5)*(6.58-span/4) : -6.58+span*(i+.5-.5*(j%2))
      box(g,x,-.052,z,span*(half?.5:1)-.012,.104,.609,
        colors[(i*i+j+i*j)%5],stone?.049:.014)
    }
  }
}
function interior(space,room=false) {
  const g=space.root
  floor(g)
  const rear=group(g,0,0,-4.81), left=group(g,-6.41,0,0,pi/2)
  for (const [wall,w,n] of [[rear,13.04,26],[left,9.73,19]]) {
    box(wall,0,2,-.097,w,4,.241,room?'#ffe1cf':'#fff0c8',.082)
    box(wall,0,.522,.068,w,1.046,.116,room?'#c6a1b6':oak)
    for(let i=0;i<n;i++) {
      const x=(i-(n-1)/2)*w/n
      box(wall,x,.538,.121,w/n-.024,.912,.09,room?'#edbcc1':sand,.015)
      if(room)for(let j=0;j<4;j++){
        oval(wall,x+.104*(j%2),1.51+j*.652,.035,.047,.047,.019,'#f8bbab')
      }
    }
    for(const y of [.115,1.054])box(wall,0,y,.161,w,.15,.162,room?cream:honey)
    box(wall,0,4.011,-.066,w+.151,.183,.39,oak,.058)
    box(wall,0,4.117,-.066,w+.164,.081,.41,honey)
    for(const i of sides)box(wall,(w/2-.096)*i,2,-.035,.232,4.073,.371,oak,.047)
  }
  return {rear,left}
}
function pane(wall,x,w,room=false) {
  picture(wall,x,2.386,.085,w,2.277,(ctx,W,H)=>{
    const sky=ctx.createLinearGradient(0,0,0,H)
    sky.addColorStop(0,room?'#a18dcf':'#8aceea')
    sky.addColorStop(.84,room?'#ffceaa':'#fff9cd')
    ctx.fillStyle=sky;ctx.fillRect(0,0,W,H)
    function circle(x,y,r,c) {
      ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fillStyle=c;ctx.fill()
    }
    if(room) {
      for(let i=0;i<33;i++)circle((i*181)%W,(i*127)%(H*.66),3.3,milk)
      circle(W*.71,H*.305,H*.122,'#fff3ad')
    }
    for(let i=0;i<3;i++)for(let j=-1;j<2;j++) {
      circle((.157+i*.38)*W+j*54,H*(.476-i*.104),56-j*j*24,room?'#ffded9':milk)
    }
    for(let j=0;j<3;j++)for(let i=0;i<10;i++) {
      const c=room?['#bf92af','#937eab','#867393']:['#afcd80','#94c483','#6ea966']
      circle(i*87,H*(.83+j*.109+.07*Math.cos(i*1.72+j)),115,c[j])
    }
  })
  for(const dir of sides) {
    box(wall,x+dir*w/2,2.38,.15,.166,2.497,.173,honey)
    box(wall,x,2.38+dir*1.15,.15,w+.173,.159,.165,honey)
  }
  box(wall,x,2.353,.181,.076,2.249,.144,cream)
  box(wall,x,2.716,.181,w,.081,.127,cream)
  box(wall,x,1.227,.28,w+.384,.172,.54,honey)
  box(wall,x,3.65,.277,w+.506,.102,.163,ink)
  for(const i of sides)for(let j=0;j<3;j++) {
    const xx=x+i*(w*.5-.148*j+.096)
    const c=room ? (j%2?'#cf8b9a':'#f4a7ae'):(j%2?'#83b4a3':'#aad3ad')
    box(wall,xx,2.523,.36+j*.038,.202,2.199-.094*j,.173,c,.074).rotation.z=-i*.072*j
  }
  plant(wall,x-w*.25,1.324,.275,.597,cream,true)
}

// Every writing surface is at the same height. Mugs and pencils sit outside
// the area occupied by a player's notebook or laptop.
function desks(space,x,z,kind) {
  const school=kind==='class', bedroom=kind==='room'
  const g=group(space.root,x,0,z), w=school ? 3.97:3.91
  const cushion=school?'#cf5c4f':bedroom?'#e597aa':mint
  space.block(x,z,w,1.2)
  shade(g,0,.038,0,w*1.47,2.536,.24)
  for(const side of sides) {
    const xx=side*.872
    space.seats.push({x:x+xx,z:z-.934,yaw:0})
    const b=group(g,xx,0,-.934)
    shade(b,0,.034,0,1.623,1.487)
    for(const i of sides) {
      box(g,side*(w/2-.234),.37,i*.438,.127,.74,.128,school?ink:oak)
      for(const j of sides)box(b,i*.333,.207,j*.302,.093,.414,.091,school?ink:oak)
      box(b,i*.346,.704,-.339,.087,.651,.088,oak)
    }
    box(b,0,.361,0,.947,.132,.851,oak,.061)
    box(b,0,.431,0,.925,.098,.834,cushion,.048)
    box(b,0,.947,-.371,1.074,.418,.155,ink,.069)
    box(b,0,.947,-.328,1.04,.379,.174,cushion,.085)
    for(const i of sides)oval(b,i*.427,.94,-.244,.028,.024,.016,gold)
  }
  box(g,0,.609,0,w-.316,.308,1.025,school?oak:honey)
  box(g,0,.609,.518,w-.386,.217,.036,school?sand:cream,.013)
  box(g,0,.749,0,w,.142,1.204,ink,.063)
  box(g,0,.795,0,w+.016,.13,1.214,bedroom?'#ffdcaf':sand,.056)
  for(let i=0;i<9;i++) {
    const xx=-1.661+.396*i
    oval(g,xx,.861,.416*Math.cos(i*4.43),.091+.084*Math.sin(i),.0014,.011,honey)
  }
  if(school) {
    plant(g,-1.63,.86,.207,.554,x<0?red:mint)
    round(g,1.654,.994,.224,.121,.26,x<0?blue:gold)
    for(let i=-1;i<=1;i++) {
      box(g,1.644+i*.062,1.147,.226,.036,.38,.032,[red,mint,ink][i+1],0).rotation.z=-.15*i
    }
  } else {
    plant(g,0,.86,.18,.528,cream,true)
    tea(g,-1.633,.86,.189,cushion)
    if(bedroom) books(g,1.579,.86,.148,2)
    else tea(g,1.631,.86,.168,red)
  }
}

function chalkboard(ctx,W,H) {
  ctx.fillStyle='#366259';ctx.fillRect(0,0,W,H)
  function line(points,c=cream,b=4) {
    ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle=c;ctx.lineWidth=b
    ctx.beginPath()
    for (const [x,y] of points) ctx.lineTo(x,y)
    ctx.stroke()
  }
  function circle(x,y,r,c) {
    ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.strokeStyle=c;ctx.lineWidth=4;ctx.stroke()
  }
  ctx.fillStyle=cream;ctx.textAlign='center'
  ctx.font='bold 75px "Comic Sans MS", cursive'
  ctx.fillText('Study Club',W/2,H*.499)
  line([[169,153],[330,146],[578,151]],'#f2ce81',5)
  ctx.font='bold 35px "Comic Sans MS", cursive'
  ctx.fillStyle='#d4f0bf';ctx.fillText('a²  +  b²  =  c²',W/2,209)
  line([[37,160],[37,62],[141,160],[37,160]])
  line([[38,135],[60,135],[60,161]],blush)
  line([[628,162],[728,162],[728,62],[628,162]])
  line([[704,162],[704,137],[728,137]],blush)
  for(const [x,y] of [[164,46],[604,204],[565,61],[127,199]]) {
    line([[x,y-13],[x+3,y-3],[x+14,y],[x+3,y+3],[x,y+13],[x-3,y+3],
      [x-14,y],[x-3,y-3],[x,y-13]],'#ffdc84',3)
  }
  for(const [x,y,r] of [[75,203,11],[681,210,7],[546,197,6]])circle(x,y,r,blush)
}
function pinboard(wall,x,y,w,h) {
  const g=group(wall,x,y,.116)
  box(g,0,0,0,w+.217,h+.217,.159,ink,.063)
  box(g,0,0,.072,w+.121,h+.121,.129,honey)
  box(g,0,0,.132,w,h,.074,'#cf935c')
  for(let i=0;i<5;i++){
    const page=group(g,(i%3-.98)*w*.303+(i>=3?.17*w:0),i>=3?-.211*h:.201*h,.189+i*.01)
    page.rotation.z=.146*Math.sin(i*4.4)
    box(page,0,0,0,w*.267,h*.409,.031,[milk,'#ffdd90','#bfe7c6',blush,milk][i])
    oval(page,0,h*.15,.043,.049,.049,.024,i%2 ? teal:red)
    if(i%2===0)for(let j=0;j<3;j++) {
      box(page,0,h*(.039-.071*j),.023,w*(.144+.048*Math.sin(i+j)),.022,.02,oak,0)
    } else flower(page,0,-.029,.022,.076,cream)
  }
}
function globe(g,x,y,z) {
  const p=group(g,x,y,z)
  round(p,0,.05,0,.312,.103,oak)
  round(p,0,.239,0,.074,.38,honey)
  const earth=group(p,0,.672,0)
  earth.rotation.z=-.35
  mesh(earth,hoop,honey,0,0,0).scale.set(.474,.474,.217)
  oval(earth,0,0,0,.409,.409,.409,'#72bacc')
  for(const [x,y,r] of [[.156,.132,.129],[.073,-.084,.078],[-.143,.088,.091],[-.175,-.047,.074],[-.092,.176,.078]]){
    oval(earth,x,y,Math.sqrt(.156-x*x-y*y),r,.96*r,.049,'#aed078')
  }
}
export function buildClassroom() {
  const space=scene('Study Club'), {root:g,block}=space
  const {rear,left}=interior(space)
  for(const x of [-2.314,1.156])pane(left,x,2.687)
  strand(left,-4.655,9.36,4.217,.563,14,true)
  vine(left,-4.333,4.136,.294)
  box(rear,0,2.336,.156,6.674,2.414,.205,ink,.07)
  box(rear,0,2.336,.254,6.566,2.324,.119,honey,.052)
  picture(rear,0,2.337,.326,6.368,2.129,chalkboard)
  box(rear,0,1.233,.391,6.72,.139,.536,oak)
  box(rear,2.65,1.396,.477,.553,.174,.246,ink)
  box(rear,2.65,1.48,.477,.561,.058,.263,cream)
  for(let j=0;j<3;j++)box(rear,-2.514+.283*j,1.337,.438,.223,.065,.064,[milk,blush,gold][j])
  pinboard(rear,4.734,2.404,2.28,1.941)
  const tick=clock(rear,-4.811,3.127,.187)
  const rack=shelf(space,-4.951,-4.042,0,2)
  globe(rack,0,1.563,-.088)
  for(const x of [-3.315,3.316])for(const z of [-2.006,.846,3.698])desks(space,x,z,'class')
  for(const [x,z,s,c] of [[5.724,-3.973,1.563,red],[-5.868,4.184,1.157,mint],[5.94,4.272,.99,cream]]) {
    plant(g,x,0,z,s,c,true)
    block(x,z,.772*s,.772*s)
  }
  vine(rear,-3.388,4.094,.431)
  vine(rear,6.112,4.143,.409,1.36)
  return {...space.done(),update:tick}
}

function rug(g,x,z,r) {
  const p=group(g,x,0,z)
  for(const [d,h,c] of [[1,.02,'#cd7774'],[.961,.025,'#ffa9aa'],[.847,.03,cream],[.793,.036,'#f9b8b7']]) {
    round(p,0,h/2,0,r*d,h,c,new T.CylinderGeometry(1,1,1,48))
  }
  for(let i=0;i<33;i++) {
    const a=tau*i/33
    box(p,.916*r*Math.sin(a),.028,.916*r*Math.cos(a),.148,.014,.043,cream,.006).rotation.y=a
  }
}
function lamp(g,x,z) {
  const p=group(g,x,0,z)
  round(p,0,.082,0,.416,.163,ink)
  round(p,0,.16,0,.312,.108,oak)
  round(p,0,1.182,0,.054,2.122,honey)
  oval(p,0,2.114,0,.221,.242,.216,light)
  round(p,0,2.364,0,.591,.634,'#ffcc76',taper)
  round(p,0,2.086,0,.588,.075,cream)
  round(p,0,2.681,0,.374,.067,cream)
  oval(p,0,2.771,0,.077,.089,.077,gold)
  glow(p,0,2.042,0,1.456)
}
function bearPillow(g,x,y,z,s) {
  const p=group(g,x,y,z)
  p.scale.setScalar(s)
  for(const i of sides)oval(p,i*.396,.284,0,.209,.208,.172,honey)
  oval(p,0,0,0,.56,.483,.325,honey)
  for(const i of sides) {
    oval(p,i*.209,.046,.309,.037,.053,.023,ink)
    oval(p,i*.314,-.064,.274,.082,.046,.029,blush)
  }
  oval(p,0,-.065,.321,.132,.114,.044,cream)
  oval(p,0,-.014,.367,.062,.043,.027,ink)
}
function bed(space,x,z) {
  const p=group(space.root,x,0,z)
  space.block(x,z,3.179,4.597)
  shade(p,0,.013,0,4.31,6.73,.4)
  box(p,0,.383,0,3.171,.572,4.551,oak,.183)
  box(p,0,.624,0,3.194,.188,4.581,honey,.089)
  box(p,0,1.033,-2.156,3.31,1.917,.211,oak,.1)
  box(p,0,1.474,-2.059,3.097,.883,.127,honey)
  box(p,0,.863,0,3.081,.494,4.422,cream,.232)
  for(const i of sides){
    box(p,i*1.511,1.056,-2.034,.18,2.037,.227,honey,.085)
    oval(p,i*1.511,2.138,-2.034,.157,.166,.157,sand)
    box(p,i*.673,1.323,-1.522,1.296,.457,.887,milk,.212).rotation.x=.317
  }
  bearPillow(p,.316,1.473,-1.101,.913)
  box(p,0,1.032,.746,3.19,.419,3.159,'#74a9ca',.191)
  box(p,0,1.146,-.683,3.187,.297,.538,'#bbdce1',.142)
  for(let j=0;j<4;j++)for(let i=-2;i<=2;i++) {
    const f=group(p,i*.585,1.249,-.124+.62*j)
    f.rotation.x=-pi/2
    if((i+j)%2)flower(f,0,0,0,.077,milk)
    else oval(f,0,0,0,.082,.082,.022,'#9cccd9')
  }
  box(p,0,.548,2.254,3.222,.798,.16,honey,.077)
}
function chair(space,x,z) {
  const yaw=.444
  const p=group(space.root,x,0,z,yaw)
  space.seats.push({x:x+.333*Math.sin(yaw),z:z+.333*Math.cos(yaw),yaw,bench:true})
  space.block(x,z,2.18,1.876)
  shade(p,0,.011,0,3.69,2.617,.35)
  for(const i of sides)for(const j of sides) {
    round(p,.742*i,.103,.576*j,.088,.221,oak)
  }
  box(p,0,.279,0,2.147,.291,1.825,teal,.144)
  box(p,0,.912,-.681,2.114,1.51,.541,mint,.267)
  for(const i of sides)box(p,.88*i,.62,.083,.482,.899,1.741,mint,.223)
  box(p,0,.453,.234,1.484,.294,1.341,cream,.146)
  box(p,-.216,.928,-.251,.761,.736,.287,blush,.14).rotation.z=.239
  flower(p,-.212,.951,-.094,.133,cream)
}
function sleepingCat(space,x,z) {
  const cushion=group(space.root,x,0,z,.213)
  space.block(x,z,1.796,1.242)
  shade(cushion,0,.013,0,2.919,1.987)
  oval(cushion,0,.186,0,1.044,.231,.733,'#d07f80')
  oval(cushion,0,.287,0,.952,.217,.666,blush)
  const p=group()
  oval(p,.069,.631,-.084,.733,.336,.477,'#d78f50')
  for(let i=-1;i<2;i++) {
    oval(p,.231*i+.204,.87,-.082,.062,.122,.271,'#b97046')
  }
  oval(p,.237,.518,.282,.512,.104,.159,'#f2b065')
  oval(p,-.183,.527,.291,.179,.107,.142,cream)
  const head=group(p,-.441,.733,.136)
  for(const i of sides){
    const ear=mesh(head,new T.ConeGeometry(.16,.376,6),honey,i*.246,.246,0)
    ear.rotation.z=-.289*i
  }
  oval(head,0,0,0,.412,.32,.323,'#eca65b')
  oval(head,0,-.112,.292,.153,.101,.048,cream)
  oval(head,0,-.076,.341,.039,.029,.021,ink)
  for(const i of sides) {
    tube(head,[[i*.118,.017,.301],[i*.181,-.021,.294],[i*.224,.013,.27]],.014,ink)
  }
  instance(p)
  cushion.add(p)
  p.userData.animated=true
  return t=>{
    const breath=.036*Math.sin(t*2.6)
    p.scale.y=1+breath
    p.position.y=-.456*breath
  }
}
export function buildRoom() {
  const space=scene('My room'), {root:g,block}=space
  const {rear,left}=interior(space,true)
  pane(rear,3.069,3.871,true)
  pinboard(rear,-2.4,2.441,2.737,1.718)
  const tick=clock(rear,-5.101,2.8,.196)
  strand(rear,-6.221,6.868,4.121,.509,10)
  strand(left,-4.691,9.185,4.216,.573,14)
  pane(left,1.981,2.263,true)
  const door=group(left,-2.88,0,.183)
  box(door,0,1.51,0,1.825,3.029,.159,ink,.062)
  box(door,0,1.461,.068,1.551,2.91,.133,oak)
  for(const y of [.718,2.122])box(door,0,y,.126,1.238,1.142,.086,honey)
  oval(door,.537,1.396,.223,.115,.117,.116,gold)
  box(door,0,3.246,0,1.387,.504,.123,cream,.058)
  flower(door,0,3.249,.086,.107,blush)
  vine(left,-4.388,4.143,.291,1.38)
  vine(rear,5.883,4.124,.264,1.12)
  shelf(space,.134,-4.05,0,3)
  bed(space,4.164,-2.028)
  desks(space,-2.628,-1.607,'room')
  rug(g,.21,1.77,1.799)
  chair(space,-4.381,2.747)
  lamp(g,-5.516,.628)
  block(-5.516,.628,.813,.813)
  for(const [x,z,s,c] of [[-5.735,-3.738,1.63,blush],[5.834,3.901,1.827,cream],[-2.69,4.164,.847,oak]]) {
    plant(g,x,0,z,s,c,true)
    block(x,z,.703*s,.703*s)
  }
  const result=space.done()
  const breathe=sleepingCat(space,3.238,2.662)
  result.update=t=>{tick();breathe(t)}
  return result
}

function planter(space,x,z,w,yaw=0) {
  const g=group(space.root,x,0,z,yaw)
  space.block(x,z,yaw?.833:w,yaw?w:.833)
  shade(g,0,.013,0,w+.783,1.193)
  box(g,0,.27,0,w,.54,.715,oak,.093)
  box(g,0,.524,0,w+.079,.114,.811,honey,.053)
  box(g,0,.572,0,w-.072,.059,.703,ink)
  const n=Math.floor(w/.316)
  for(let i=0;i<n;i++) {
    const xx=(i-(n-1)/2)*.31
    oval(g,xx,.68,0,.338,.271+.137*Math.cos(i*1.7),.326,[sage,'#72b45f','#9cc861'][i%3])
    flower(g,xx,.87+.129*Math.cos(i*2.28),.207,.106,[blush,cream,gold,red][i%4])
  }
}
function bench(space,x,z) {
  const p=group(space.root,x,0,z)
  space.block(x,z,3.117,.863)
  shade(p,0,.012,0,4.133,1.782,.381)
  for(const k of sides) {
    space.seats.push({x:x+k*.779,z:z+.065,yaw:0,bench:true})
    for(const j of sides)box(p,k*1.198,.218,j*.287,.109,.443,.117,ink)
    box(p,k*1.198,.465,0,.12,.134,.863,ink)
    box(p,k*1.198,.754,-.366,.112,.808,.113,ink)
  }
  for(let j=-1;j<=1;j++){
    box(p,0,.546,.261*j,3.044,.123,.246,honey)
  }
  for(let i=0;i<=1;i++){
    box(p,0,.846+.268*i,-.291,3.052,.238,.104,honey)
    for(const k of sides)oval(p,k*1.198,.846+.268*i,-.229,.032,.035,.019,ink)
  }
}
function streetlight(space,x,z) {
  const p=group(space.root,x,0,z)
  space.block(x,z,.548,.548)
  const black='#554842'
  round(p,0,.076,0,.284,.145,black)
  round(p,0,.248,0,.193,.365,black,taper)
  round(p,0,1.207,0,.064,2.041,black)
  round(p,0,2.187,0,.273,.113,black)
  round(p,0,2.274,0,.172,.136,gold)
  box(p,0,2.584,0,.414,.606,.414,light,.074)
  for(const i of sides)for(const j of sides) {
    box(p,i*.217,2.571,j*.217,.057,.566,.057,black)
  }
  box(p,0,2.866,0,.641,.102,.647,black)
  mesh(p,new T.ConeGeometry(.414,.28,4),black,0,3.04,0).rotation.y=pi/4
  oval(p,0,3.194,0,.062,.089,.063,gold)
  glow(p,0,2.601,0,1.041)
}
function shop(space,x,bakery) {
  const p=group(space.root,x,0,-3.845)
  space.block(x,-4.116,5.81,1.713)
  const accent=bakery?'#ec786a':'#64b8a4'
  const base=bakery?'#ffddac':'#ceead1'
  box(p,0,1.71,-.293,5.782,3.442,1.397,base,.121)
  box(p,0,.29,.372,5.78,.594,.169,honey)
  for(const k of sides)box(p,k*2.741,1.722,.428,.223,3.45,.206,oak)
  box(p,0,3.462,-.263,5.893,.215,1.632,oak,.089)
  box(p,0,3.59,-.263,5.943,.145,1.724,honey,.063)
  for(let i=0;i<17;i++){
    box(p,(i-8)*.341,3.704,-.291,.319,.189,1.588,bakery?'#d9735f':'#75a1a1',.081)
  }
  const dir=bakery?1:-1
  // Painted shop door with a transom window and brass knob.
  const door=group(p,dir*1.786,0,.464)
  box(door,0,1.293,0,1.394,2.602,.149,ink,.067)
  box(door,0,1.244,.076,1.198,2.519,.118,accent)
  box(door,0,1.773,.137,.971,1.161,.11,cream)
  box(door,0,1.775,.208,.846,1.036,.051,'#779096')
  box(door,0,1.774,.241,.058,1.045,.042,cream)
  box(door,0,1.711,.241,.862,.054,.044,cream)
  box(door,0,.576,.147,.954,.71,.066,bakery?'#de705d':'#529786')
  oval(door,-dir*.45,1.068,.246,.081,.085,.093,gold)
  box(door,0,.052,.18,1.584,.109,.675,cream)
  // Display case and counter.
  const win=group(p,-dir*.874,0,.491)
  box(win,0,1.503,0,3.132,1.955,.169,ink,.078)
  box(win,0,1.505,.092,2.932,1.801,.078,'#875851')
  box(win,0,1.885,.14,2.816,.916,.043,bakery?'#f5c37b':'#d1ead0')
  box(win,0,.709,.288,3.247,.183,.744,honey)
  box(win,0,1.45,.262,3.012,.116,.536,cream)
  for(const k of sides)box(win,k*1.506,1.539,.241,.149,1.996,.259,cream)
  if(bakery){
    for(let i=0;i<5;i++){
      const xx=.553*(i-2)
      round(win,xx,.922,.339,.231,.26,milk)
      round(win,xx,.931,.339,.235,.062,blush)
      oval(win,xx,1.15,.339,.091,.126,.097,red)
      oval(win,xx,1.265,.339,.071,.027,.031,sage)
      oval(win,xx,1.646,.318,.246,.157,.167,'#c97a38')
      for(let j=-1;j<=1;j++){
        oval(win,xx+.089*j,1.754-.019*j*j,.377,.024,.032,.097,sand).rotation.y=.24
      }
    }
  } else {
    for(let i=0;i<4;i++){
      plant(win,.68*(i-1.5),.796,.382,.543,spectrum[i],true)
      plant(win,.651*(i-1.5),1.512,.297,.489,cream)
    }
  }
  // Striped fabric awnings and hand-lettered shop names.
  for(let i=0;i<15;i++){
    const xx=(i-7)*.393, c=i%2?milk:accent
    box(p,xx,2.631,.828,.394,.127,1.148,c,.039).rotation.x=.421
    box(p,xx,2.329,1.324,.393,.149,.117,c,.038)
    oval(p,xx,2.243,1.331,.196,.142,.074,c)
  }
  box(p,0,3.147,.519,3.756,.783,.228,ink,.105)
  box(p,0,3.147,.626,3.653,.697,.107,cream,.049)
  picture(p,0,3.154,.689,3.257,.544,(ctx,w,h)=>{
    ctx.fillStyle=cream;ctx.fillRect(0,0,w,h)
    ctx.fillStyle=bakery?'#994b38':'#356c5d'
    ctx.font='bold 86px "Comic Sans MS",cursive'
    ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.fillText(bakery?'Bun Bakery':'Petal & Stem',w/2,h/2)
  })
  for(const k of sides)flower(p,k*2.26,3.174,.468,.163,accent)
  if(bakery)planter(space,x-.893,-2.616,2.871)
  else planter(space,x+.841,-2.621,2.902)
}
function fountain(space,x,z) {
  const p=group(space.root,x,0,z)
  space.block(x,z,2.497,2.437)
  shade(p,0,.014,0,4.152,4.148,.379)
  const water='#75c9cb', pale='#b8eff1', stone='#dbac87'
  // Circular paving breaks up the grid of cobbles.
  for(let i=0;i<27;i++){
    const a=tau*i/27
    box(p,1.502*Math.sin(a),.022,1.502*Math.cos(a),.319,.043,.393,
      i%3===0?mint:cream,.019).rotation.y=a
  }
  const drum=new T.CylinderGeometry(1,1,1,40)
  round(p,0,.11,0,1.327,.172,stone,drum)
  round(p,0,.264,0,1.236,.313,sand,drum)
  round(p,0,.459,0,1.336,.191,cream,drum)
  round(p,0,.545,0,1.161,.061,water,drum)
  round(p,0,.648,0,.479,.127,cream,drum)
  round(p,0,.965,0,.284,.586,sand,taper)
  round(p,0,1.265,0,.676,.277,stone,taper).rotation.x=pi
  round(p,0,1.427,0,.699,.119,cream,drum)
  round(p,0,1.49,0,.616,.044,water,drum)
  round(p,0,1.611,0,.173,.243,sand)
  // A tiny brass duck at the top.
  oval(p,0,1.878,0,.348,.206,.243,gold)
  oval(p,.193,2.094,.077,.201,.205,.192,gold)
  oval(p,.27,2.067,.257,.124,.053,.109,'#e58242')
  oval(p,.168,2.153,.269,.028,.034,.021,ink)
  oval(p,.349,2.153,.176,.028,.034,.021,ink)
  oval(p,-.029,1.853,.213,.19,.088,.061,'#ffdf83')
  for(let i=0;i<7;i++) {
    const a=i*tau/7
    const path=Array.from({length:8},(_,j)=>{
      const t=j/7,r=.587+.395*t
      return [r*Math.sin(a),1.49+.24*t-1.17*t*t,r*Math.cos(a)]
    })
    tube(p,path,.037,pale)
    oval(p,.991*Math.sin(a),.595,.991*Math.cos(a),.146,.054,.132,pale)
  }
}
export function buildPlaza() {
  const space=scene('Market square'), {root:g}=space
  floor(g,true)
  shop(space,-3.288,true)
  shop(space,3.288,false)
  streetlight(space,-5.968,-.994)
  streetlight(space,5.968,-.994)
  fountain(space,0,-1.256)
  desks(space,-3.387,1.395,'plaza')
  desks(space,3.387,1.395,'plaza')
  bench(space,-3.233,4.082)
  bench(space,3.226,4.082)
  for(const k of sides) {
    planter(space,k*5.904,3.339,2.015,pi/2)
    planter(space,k*6.077,.811,2.031,pi/2)
  }
  const result=space.done()
  const drops=new T.InstancedMesh(small,new T.MeshBasicMaterial({color:'#d4fffb'}),35)
  const dot=new T.Object3D()
  drops.frustumCulled=false
  g.add(drops)
  drops.userData.animated=true
  result.update=t=>{
    for(let i=0;i<35;i++) {
      const a=tau*(i%7)/7+.131*Math.sin(i*2)
      const k=(t*1.34+i*.114)%1
      const r=.956+k*.183
      dot.scale.setScalar(.043*Math.sin(k*pi))
      dot.position.set(r*Math.sin(a),.574+1.257*k*(1-k),r*Math.cos(a)-1.256)
      dot.updateMatrix()
      drops.setMatrixAt(i,dot.matrix)
    }
    drops.instanceMatrix.needsUpdate=true
  }
  result.update(0)
  return result
}
