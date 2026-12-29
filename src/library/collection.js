import * as T from 'three'
import { C,pi,tau,sides,rng,group,board,round,oval,beam,archBlock,art,mat,shadow,pot,hoop,badge,palm } from './kit.js'

// Miniature original prints for the exhibit wall, also used for close-ups.
export const prints=[
  ['Nile atlas','Follow the river north through the city. Try sketching the islands and bridges from memory.'],
  ['Illuminated pages','Look closely at the gold border. Each rosette starts with the same eight-pointed star.'],
  ['Botanical study','Papyrus grows on tall triangular stems. Its crown inspired the shape of columns in ancient Egypt.'],
  ['Cairo at dusk','A tiny city of warm domes, towers and rooftops beyond the river.'],
  ['A sail on the Nile','A felucca catches the last light before evening.'],
  ['The old courtyard','Rows of pointed arches frame a courtyard in the afternoon sun.'],
]
export function drawPrint(c,W,H,n){
  const r=rng(159+n*4371)
  c.save()
  c.scale(W/400,H/320)
  function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
  function line(points,col,width=2,fill=false){
    c.beginPath()
    points.forEach(([x,y],j)=>j?c.lineTo(x,y):c.moveTo(x,y))
    c.lineWidth=width;c.strokeStyle=col;c.stroke()
    if(fill){c.fillStyle=fill;c.fill()}
  }
  function circle(x,y,r,col){c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,tau);c.fill()}
  function star(x,y,s,col,fill){
    const a=[]
    for(let j=0;j<=16;j++){
      const t=j*pi/8,u=j%2?s*.65:s
      a.push([x+u*Math.cos(t),y+u*Math.sin(t)])
    }
    line(a,col,2,fill)
  }
  const ink='#683f2f',honey='#dfad5b',blue='#27515b'
  const sky=c.createLinearGradient(0,0,0,320)
  sky.addColorStop(0,n===4?'#9dbbc3':'#d8a98b');sky.addColorStop(.6,'#fff0bf');sky.addColorStop(1,'#da9766')
  rect(0,0,400,320,sky)
  if(n===0){
    rect(0,0,400,320,'#ecd09c')
    for(let j=0;j<720;j++){
      const x=r()*400,y=r()*320
      rect(x,y,6+r()*15,3+r()*9,['#d79766','#c9ac75','#af875d','#e4b386'][j%4])
    }
    for(let i=0;i<8;i++)line([[60*i,0],[187,172],[60*i+15,320]],'#fff2be',3)
    line([[242,-10],[191,73],[217,108],[172,175],[172,215],[209,255],[175,330]],'#568e96',29)
    line([[241,-10],[193,76],[218,106],[172,174],[172,215],[209,255],[175,331]],'#94b7ae',18)
    line([[195,87],[199,121],[178,151]],'#84ae9f',11)
    for(let j=0;j<5;j++){
      const y=29+58*j;line([[116,y],[242,y+8]],ink,3)
    }
    rect(266,21,111,48,'#fae5b8');c.fillStyle=ink;c.font='italic bold 23px Georgia';c.fillText('Cairo',289,53)
    star(56,259,31,ink,'#f6d47e')
    circle(56,259,7,ink)
  }else if(n===1){
    rect(0,0,400,320,blue)
    for(let k=0;k<2;k++){
      const x=k*194+8
      rect(x,9,189,303,honey);rect(x+5,14,179,293,'#813832');rect(x+10,19,169,283,'#fae5b6')
      rect(x+20,29,149,262,blue)
      for(let i=0;i<11;i++)for(let j=0;j<6;j++)star(x+36+j*23,46+i*22,10,honey,i%2?ink:'#804837')
      rect(x+27,96,135,151,'#ebcb99')
      for(let j=0;j<12;j++)for(let a=0;a<13;a++)rect(x+34+a*9,101+j*12+3*r(),r()*7+2,2,ink)
      star(x+95,67,38,honey,'#953c39');star(x+95,67,22,honey,blue);circle(x+95,67,8,honey)
    }
  }else if(n===2){
    rect(0,0,400,320,'#f6d99d')
    for(let j=0;j<6;j++){
      const x=50+r()*300,y=35+r()*157
      line([[191,311],[x,y]],'#746032',5)
      for(let k=-7;k<=7;k++){
        const a=k*.19
        line([[x,y],[x+Math.sin(a)*55,y-38*Math.cos(a)]],k%2?'#7c803d':'#426552',4)
      }
    }
    for(let j=0;j<7;j++){
      const a=j*.44+.29
      line([[185,305],[185+105*Math.cos(a),305-100*Math.sin(a)],[185+148*Math.cos(a+.08),303-150*Math.sin(a+.08)]],blue,1,'#54705a')
    }
  }else{
    circle(306,71,36,'#ffe9a4')
    for(let j=0;j<16;j++){
      const x=j*27,h=56+r()*92
      const col=['#c88552','#ad6647','#df9d63'][j%3]
      rect(x,223-h,31,h,col)
      if(j%3===1)circle(x+14,223-h,14,col)
      for(let k=0;k<5;k++)rect(x+6,228-h+k*19,6,12,'#673927')
    }
    rect(0,220,400,110,n===5?'#d99461':'#759ba0')
    if(n===3){
      for(const x of [51,162,189]){
        rect(x,52,13,186,ink);rect(x-6,97,25,6,ink)
        line([[x-3,52],[x+7,12],[x+15,52]],ink,2,ink)
      }
      circle(109,161,47,'#914432')
      rect(61,163,98,75,'#924632')
      for(let j=0;j<5;j++)rect(68+j*19,180,10,41,'#f4ba73')
    }
    if(n===4){
      line([[86,251],[296,250],[274,271],[117,271]],ink,4,ink)
      line([[172,249],[205,36],[271,228]],ink,3,'#ffecc2')
      line([[85,238],[190,66],[162,235]],ink,3,'#fff0cb')
    }
    if(n===5){
      rect(0,0,400,47,ink)
      for(let j=0;j<4;j++){
        const x=j*129
        rect(x-14,42,33,240,ink)
        line([[x+1,49],[x+8,135],[x+24,80],[x+69,45],[x+108,80],[x+128,135],[x+134,46]],ink,7,ink)
      }
    }
    for(let j=0;j<33;j++)rect(r()*400,r()*84+228,12+r()*41,2,'#ffefb76b')
  }
  for(let j=0;j<1400;j++)rect(r()*400,r()*320,1.9,1,'#69452128')
  c.strokeStyle='#d3974c';c.lineWidth=5;c.strokeRect(6,6,388,308)
  c.restore()
}
function framed(g,x,y,w,h,n,z=.143){
  board(g,x,y,z,w+.118,h+.118,.091,'#472a21',1)
  board(g,x,y,z+.055,w,h,.041,C.cream)
  art(g,x,y,z+.077,w-.094,h-.105,'gallery'+n,(c,W,H)=>drawPrint(c,W,H,n),256)
}
function label(g,x,y,w,h=.35){
  art(g,x,y,.157,w,h,'catalogue',(c,W,H)=>{
    c.fillStyle='#fff1dd';c.fillRect(0,0,W,H)
    c.fillStyle='#724933';c.fillRect(W*.05,H*.09,W*.55,H*.114)
    for(let j=0;j<6;j++)c.fillRect(W*.05,H*(.3+j*.098),W*.855,H*.042)
  },64)
}
function screen(p){
  for(let j=-2;j<=2;j++){
    const g=group(p,j*.746,0,.03*Math.abs(j))
    const walnut='#6a3828'
    board(g,0,1.051,0,.744,1.925,.114,walnut)
    for(const s of sides)board(g,s*.387,1.631,.006,.079,3.21,.138,C.ink)
    board(g,0,3.171,0,.816,.137,.16,C.ink)
    archBlock(g,0,2.448,0,.717,.693,.111,walnut)
    for(let k=0;k<3;k++){
      const y=.443+k*.589
      board(g,0,y,.078,.536,.51,.076,'#4b2c21',1)
      board(g,0,y,.139,.312,.311,.065,C.walnut).rotation.z=pi/4
      board(g,0,y,.182,.162,.178,.042,C.oak).rotation.z=pi/4
    }
    if(j%2===0)framed(g,0,3.497,.536,.485,j===0?3:5,.073)
  }
}
function openBook(g,x,y,z,s=1,kind=1){
  const p=group(g,x,y,z,.12)
  p.scale.setScalar(s)
  for(const i of sides){
    board(p,i*.314,.059,0,.653,.071,.824,C.walnut)
    board(p,i*.304,.139,.005,.608,.111,.77,C.cream,1)
  }
  mat(p,0,.2,0,1.143,.717,'folio-'+kind,(c,W,H)=>drawPrint(c,W,H,kind),256)
  board(p,0,.197,0,.028,.032,.784,C.gold)
}
export function gallery(g){
  const wall=group(g,0,0,-2.53)
  board(wall,0,2.188,0,10.269,4.377,.208,'#fff1d9')
  board(wall,0,4.389,0,10.307,.119,.283,C.oak)
  board(wall,0,.131,0,10.302,.262,.263,'#cdaf8f')
  badge(wall,0,3.835,.133,4.97,.612,'Glimpses of Cairo',C.cream,C.ink,true)
  const pieces=[[-4.24,2.933,1.15,1.09,0],[-4.25,1.463,1.175,1.146,4],[-2.98,2.679,.692,.94,5],[-2.755,1.404,1.264,.746,3],[-1.488,2.379,1.338,1.404,3],[-.24,2.617,.591,.868,1],[-.233,1.382,.669,.848,5],[1.014,2.626,1.191,1.067,4],[1.251,1.31,.731,.891,0],[2.218,2.318,.678,.811,2],[3.455,2.488,1.268,1.317,1],[4.448,1.2,.743,.847,5],[4.599,2.757,.555,1.036,0]]
  for(const [x,y,w,h,n] of pieces)framed(wall,x,y,w,h,n)
  for(const x of [-1.38,.557,2.61,3.596])label(wall,x,1.171,.611,.596)
  const l=group(g,-5,0,0,pi/2)
  board(l,0,2.121,0,5.34,4.227,.19,'#ffeaca')
  board(l,0,4.253,0,5.39,.145,.281,C.oak)
  framed(l,.473,2.472,1.759,1.907,0)
  framed(l,-1.648,2.657,1.41,1.308,3)
  label(l,1.943,2.588,.61,1.02)
  screen(group(g,4.944,0,-.55,-pi/2))
  const table=group(g,-3.98,0,1,-.254)
  board(table,0,.916,0,1.343,.109,.911,C.ink,1)
  for(const x of sides)for(const z of sides)board(table,x*.54,.45,z*.316,.074,.894,.084,C.walnut)
  openBook(table,0,.959,0,.918,2)
  shadow(g,-3.99,1,2,1.555)
}
export function vitrine(g,o){
  const model=o.kind==='model',w=o.w,d=o.d
  board(g,0,.507,0,w,.739,d,C.walnut,1)
  for(const s of sides)for(const t of sides){
    round(g,s*(w*.5-.224),.106,t*(d*.5-.207),.128,.123,C.iron).rotation.x=pi/2
    board(g,s*(w*.5-.053),1.294,t*(d*.5-.042),.051,.722,.044,'#7ca7af')
  }
  board(g,0,.861,0,w+.027,.122,d+.018,C.oak)
  board(g,0,.942,0,w-.064,.045,d-.071,model?'#a4b877':C.wheat)
  if(model){
    const random=rng()
    for(const s of sides){
      for(let n=0;n<6;n++){
        for(let k=0;k<3;k++){
          const x=n*.652-1.633, z=s*(.265+.311*k)
          const h=.063+.281*random()
          board(g,x,.966+h/2,z,.367+.168*random(),h,.244,n%2?C.sand:C.cream)
          if(k===1&&n%2===0)round(g,x,.999+h,z,.102,.126,C.clay,'shade')
          oval(g,x+.298,1.053,z,.062,.107,.058,C.ivy)
        }
      }
    }
    board(g,0,.977,0,4,.043,.197,'#ac7251')
  }else openBook(g,0,.957,0,1.33,o.theme)
  for(const s of sides)board(g,0,1.667,s*(d/2-.038),w,.035,.036,C.sky)
  mat(g,0,1.677,0,w,d,'glass cap',(c,W,H)=>{
    c.fillStyle='#c5f3fb21';c.fillRect(0,0,W,H)
    c.transform(1,0,-.5,1,0,0);c.fillStyle='#ffeec446'
    c.fillRect(W*.52,0,W*.063,H);c.fillRect(W*.613,0,W*.013,H)
  },192,true)
  badge(g,0,.598,d/2+.023,w*.616,.263,model?'NEW CAIRO':'RBSCL',C.walnut,C.cream,true)
  shadow(g,0,0,w+.89,d+1.09)
}
export function globe(g){
  round(g,0,.1,0,.61,.189,C.walnut)
  round(g,0,.54,0,.126,.918,C.brown,'vase')
  round(g,0,1.012,0,.551,.128,C.gold)
  oval(g,0,1.748,0,.814,.814,.814,'#7cbbb8')
  const random=rng()
  for(let j=0;j<10;j++){
    const view=group(g,0,1.748,0,j*2.4)
    view.rotation.x=random()*pi-1.84
    oval(view,0,0,.781,.228,.198,.07,j%2?C.sage:C.wheat)
    oval(view,.142,.126,.748,.183,.163,.063,C.sage)
  }
  hoop(g,0,1.748,0,.909,.909,C.gold)
  beam(g,[-.321,.825,0],[.311,2.775,0],.061,C.brown)
}
export function terrace(g) {
  mat(g,0,.031,0,44,11.17,'terrace tiles',(c,W,H)=>{
    const random=rng()
    c.fillStyle='#bc8460';c.fillRect(0,0,W,H)
    for(let j=0;j<9;j++)for(let k=-1;k<20;k++){
      c.fillStyle=['#eec396','#ebb184','#eebe89','#ecb080'][Math.floor(random()*4)]
      c.fillRect((k+j%2*.5)*W/20,j*H/9,W/20-1,H/9-1)
    }
    for(let j=0;j<4;j++){
      c.fillStyle='#eee4b4';c.fillRect(0,j*5,W,3)
    }
  },1024)
  for(const s of sides)for(let j=0;j<7;j++){
    const x=s*(1.951+3.13*j)
    board(g,x,.242,5.211,2.857,.371,.542,C.oak,1)
    for(let n=-3;n<=3;n++)
      oval(g,x+.395*n,.577,5.2,.33,.277+.05*Math.cos(n+j),.251,n%2?C.sage:C.ivy)
  }
}
export function pool(g){
  for(let j=0;j<3;j++)round(g,0,.183+j*.151,0,2.148-.132*j,.231,[C.oak,C.cream,C.turquoise][j],'disc')
  hoop(g,0,.53,0,2.017,2.017,C.sand).rotation.x=pi/2
  round(g,0,.948,0,.43,.791,C.wheat,'vase')
  round(g,0,1.307,0,.81,.327,C.cream,'vase')
  round(g,0,1.471,0,.724,.042,C.turquoise)
  oval(g,0,1.713,0,.221,.36,.209,C.gold)
  for(let j=0;j<7;j++){
    const p=group(g,0,0,0,j*tau/7)
    round(p,1.453,.609,.08,.276,.035,C.ivy)
    const col=j%2?C.pink:C.cream
    for(let k=0;k<6;k++){
      const f=group(p,1.459,.659,.115,k*tau/6)
      oval(f,.088,.036,0,.068,.138,.061,col).rotation.z=-.621
    }
    oval(p,1.463,.715,.108,.087,.177,.084,C.butter)
  }
}

// Only the droplets move. Reuse the still terrace, its outlines and shadows.
const droplet=new T.SphereGeometry(1,6,4)
const clearBlue=new T.MeshBasicMaterial({color:'#c7f1eb'})
export function fountain(root,fixture){
  const drops=new T.InstancedMesh(droplet,clearBlue,49)
  drops.userData.animated=true
  drops.position.set(fixture.x,0,fixture.z)
  drops.instanceMatrix.setUsage(T.DynamicDrawUsage)
  drops.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),1.4)
  root.add(drops)
  const matrix=new T.Matrix4()
  const axes=Array.from({length:7},(_,j)=>[Math.cos(tau*j/7),-Math.sin(tau*j/7)])
  const step=t=>{
    let i=0
    for(const [x,z] of axes){
      for(let k=0;k<7;k++){
        const u=(t*1.59+k/7)%1
        const r=.69+.42*u,y=1.49+.087*u-.98*u*u
        const splash=Math.max(0,(u-.89)*9)
        const w=.033+.042*splash
        matrix.makeScale(w,(.036+u*.049)*(1-.9*splash),w).setPosition(r*x,y,r*z)
        drops.setMatrixAt(i++,matrix)
      }
    }
    drops.instanceMatrix.needsUpdate=true
  }
  step(0)
  return matchMedia('(prefers-reduced-motion: reduce)').matches?undefined:step
}

