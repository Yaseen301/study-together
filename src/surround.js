import * as T from 'three'
import {group,texture} from './models'

const tau=Math.PI*2
const soil=-.846

// Draw on the meadow in world units. Flowers, paths and pools stay put when
// the player pans or turns the camera, without a draw call for each petal.
function meadow(ctx,res,rnd,pick){
  ctx.setTransform(res/40,0,0,res/40,res/2,res/2)
  ctx.lineJoin=ctx.lineCap='round'
  function oval(x,z,w,h,c,a=0){
    ctx.beginPath();ctx.ellipse(x,z,w,h,a,0,tau)
    ctx.fillStyle=c;ctx.fill()
  }
  function stroke(c,w){
    ctx.lineWidth=w;ctx.strokeStyle=c;ctx.stroke()
  }
  function puddle(x,z,w,h,c,k=0){
    ctx.beginPath()
    for(let i=0;i<=56;i++){
      const a=i*tau/56
      const r=1+.078*Math.sin(3*a+k)+.067*Math.cos(5*a-k)+.033*Math.cos(7*a-k*.4)
      ctx.lineTo(x+w*r*Math.cos(a),z+h*r*Math.sin(a))
    }
    ctx.closePath();ctx.fillStyle=c;ctx.fill()
  }
  function path(points,c,w){
    ctx.beginPath()
    for(const [x,z] of points)ctx.lineTo(x,z)
    stroke(c,w)
  }

  // A sunny clearing with overlapping, low-contrast patches of foliage.
  ctx.fillStyle='#88a47b';ctx.fillRect(-20,-20,40,40)
  puddle(0,0,13,12,'#94af7f',3)
  puddle(0,0,10.9,9.66,'#aec78a',1)
  for(let i=0;i<462;i++){
    const x=rnd()*38-19,z=rnd()*38-19
    const c=pick(['#e9ef9b1a','#fff6ca14','#3853470d','#3c796314'])
    puddle(x,z,.28+1.4*rnd(),.24+.89*rnd(),c,rnd()*6)
  }
  for(let i=0;i<4500;i++){
    const x=rnd()*36-18,z=rnd()*36-18
    oval(x,z,.022+.125*rnd(),.012+.046*rnd(),pick(['#80965655','#fcf5bd50','#d4e09c77']),rnd()-.5)
  }
  for(let i=0;i<210;i++){
    const x=31*rnd()-15.5,z=31*rnd()-15.5
    for(let n=-1;n<2;n++){
      path([[x+n*.036,z],[x+n*.103+.06,z-.11-rnd()*.13]],'#738d6099',.04)
    }
  }

  const leftTrail=x=>.7+.54*Math.sin(x*1.1)+.32*(x+7)
  const frontTrail=z=>Math.sin(.76*z)*.93+.29*(z-5)
  const left=[],front=[]
  for(let i=0;i<100;i++){
    const t=4+i*.18
    left.push([-t,leftTrail(-t)])
    front.push([frontTrail(t),t])
  }
  for(const trail of [left,front]){
    path(trail,'#aab479',1.285)
    path(trail,'#e1cc9e',1.18)
    for(let i=0;i<170;i++){
      const [x,z]=pick(trail)
      oval(x+rnd()-.5,z+rnd()-.5,.03+rnd()*.09,.04,pick(['#bb956c42','#fff7cc44']))
    }
  }
  for(let i=0;i<6;i++){
    const x=-6.8-.69*i
    puddle(x,leftTrail(x)+.09*rnd(),.27,.23,pick(['#f5ebcb','#fff1cb','#ded8b7']),rnd()*6)
    stroke('#977853',.026)
  }
  for(let n=0;n<10;n++){
    const a=-1.81+n*.26
    puddle(5+2.57*Math.cos(a),5.2+2.3*Math.sin(a),.25,.22,pick(['#f8eac6','#e1d7b9','#f2deaf']),rnd()*6)
    stroke('#92714d',.025)
  }
  function blossom(x,z,r,c){
    for(let i=0;i<5;i++){
      const angle=i*tau/5+.14
      oval(x+.67*r*Math.cos(angle),z+.67*r*Math.sin(angle),r*.65,r*.48,c,angle)
    }
    oval(x,z,.45*r,.45*r,'#eeaf58')
  }
  for(let i=0;i<132;i++){
    const x=27*rnd()-13.5,z=25*rnd()-12.5
    if((Math.abs(x)<6.7&&Math.abs(z)<5.1)||(x<-6&&Math.abs(z-leftTrail(x))<.92)||(z>5&&Math.abs(x-frontTrail(z))<.9))continue
    const tint=pick(['#fff8dc','#ffdda2','#ffcfc3','#fffce8'])
    for(let n=0;n<5;n++){
      const a=n*2.4,r=.13*n
      blossom(x+Math.cos(a)*r,z+Math.sin(a)*r,n<3?.108:.061,n%2?tint:'#fff8e1')
    }
  }

  // A little pool with an uneven stone edge and water lilies.
  const px=8.66,pz=-2.25
  puddle(px,pz,1.83,1.71,'#759772',.38)
  puddle(px,pz,1.69,1.58,'#eee0bb',.38)
  stroke('#917653',.041)
  puddle(px,pz,1.58,1.42,'#8abec2',.38)
  stroke('#897667',.038)
  puddle(px,pz+.11,1.53,1.28,'#a9d6d6',.38)
  for(let i=0;i<26;i++){
    const a=i*tau/26
    const r=1+.078*Math.sin(3*a+.38)+.067*Math.cos(5*a-.38)+.033*Math.cos(7*a-.152)
    if(i%5===4)continue
    const x=px+1.77*r*Math.cos(a),z=pz+1.66*r*Math.sin(a)
    oval(x,z,.154+rnd()*.063,.132,pick(['#f4e2bd','#d2bf9e','#e3d5b3']),a+1.57)
    stroke('#87775c',.032)
  }
  for(let i=0;i<32;i++){
    const a=rnd()*tau,r=rnd()*1.12
    oval(px+r*Math.cos(a),pz+r*Math.sin(a),.033+.14*rnd(),.026,'#fff9ddab',-.1)
  }
  for(const [x,z,r] of [[8.59,-1.69,.28],[9.08,-2.05,.2],[8.2,-2.89,.23],[8.61,-2.99,.14]]){
    ctx.beginPath();ctx.moveTo(x,z);ctx.arc(x,z,r,.6,6.22);ctx.closePath()
    ctx.fillStyle='#a7bf68';ctx.fill();stroke('#647049',.026)
  }
  blossom(8.56,-1.79,.13,'#ffadb4')
  blossom(8.19,-2.94,.105,'#fff6e0')
  return function shadow(x,z,sx,sz){
    oval(x,z,sx,sz,'#35553814',-.25)
    oval(x+.1,z-.032,sx*.86,sz*.89,'#42533026',-.25)
  }
}

// Each tree crown is one scalloped 3D shell. The marks are painted onto its
// curved surface. Vertex colours keep a flat illustrated finish in sunlight.
export function surround(){
  const root=group()
  let seed=57991
  const rnd=()=>((seed=seed*16807%2147483647)/2147483647)
  const pick=a=>a[Math.floor(rnd()*a.length)]
  const verts=[],tints=[],faces=[]
  let shadow
  const lawn=texture(2048,2048,(ctx,w)=>{shadow=meadow(ctx,w,rnd,pick)})
  lawn.anisotropy=4
  const ground=new T.Mesh(new T.PlaneGeometry(105,105),new T.MeshBasicMaterial({map:lawn}))
  lawn.repeat.setScalar(105/40);lawn.offset.setScalar((1-105/40)/2)
  ground.rotation.x=-Math.PI/2
  ground.position.y=soil
  root.add(ground)

  function grid(n,m,fn){
    const base=verts.length/3
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const [x,y,z,color]=fn(i/n,j/m)
      verts.push(x,y,z)
      const c=color.isColor?color:new T.Color(color)
      tints.push(c.r,c.g,c.b)
      if(i===n||j===m)continue
      const ix=base+j*(n+1)+i
      faces.push(ix,ix+n+1,ix+1,ix+1,ix+n+1,ix+n+2)
    }
  }
  function oval(x,y,z,w,h,d,c){
    grid(8,4,(u,v)=>{
      const a=tau*u,b=Math.PI*(v-.5),r=Math.cos(b)
      return [x+w*r*Math.cos(a),y+h*Math.sin(b),z+d*r*Math.sin(a),c]
    })
  }
  function crown(x,y,z,w,h,d,color,bush=false,far=false){
    const k=rnd()*6
    function shell(a,b,lift=0){
      const ny=Math.sin(b),nz=Math.sin(a)*Math.cos(b),nx=Math.cos(a)*Math.cos(b)
      const r=1+lift+.051*Math.sin(nx*8+ny*6+k)*Math.cos(nz*10+k)
        +.041*Math.sin(ny*12-nz*4+k)*Math.cos(nx*11)+.027*Math.cos(19*nx+6*nz+k)
      return [x+w*r*nx,y+h*r*ny,z+d*r*nz]
    }
    const base=new T.Color(color),light=new T.Color('#f8eca3'),dark=new T.Color('#3c6450')
    grid(bush?18:far?22:30,bush?9:far?11:15,(u,v)=>{
      const a=u*tau,b=(v-.5)*Math.PI
      const p=shell(a,b)
      const level=(p[1]-y)/h+.08*Math.sin(a*7+k)-.18*Math.cos(a)
      const c=base.clone()
      if(level<-.2)c.lerp(dark,.075+(bush?.22:.15)*Math.abs(level+.2))
      if(level>.6)c.lerp(light,.08+.17*(level-.6))
      return [...p,c]
    })
    // Paired almond-shaped dabs, each with an offset little vein.
    const ink=base.clone().lerp(new T.Color('#533f2a'),.64)
    const fill=base.clone().lerp(dark,.22)
    function dab(a,b,size,tilt){
      const q=Math.cos(tilt),t=Math.sin(tilt)
      for(const [r,l,c] of [[1,.014,ink],[.71,.028,fill],[.136,.042,ink]]){
        grid(2,5,(u,v)=>{
          const dx=(u-.5)*.158*r*Math.sin(v*Math.PI)
          const dy=(v-.5)*.274*(r<.2?.62:r)
          return [...shell(a+size*(dx*q-dy*t),b+size*(dx*t+dy*q),l),c]
        })
      }
    }
    for(let i=0;i<(bush?1:far?2:3);i++){
      const a=.34+i*1.52+.41*rnd(),b=.08+rnd()*.57
      dab(a,b,1,.51)
      dab(a+.19,b+.073,.87,-.53)
    }
  }
  function trunk(x,z,s){
    const pal=pick([['#b18769','#936958'],['#d0a781','#ac806a'],['#a47f64','#926b54']])
    grid(11,4,(u,v)=>{
      const a=u*tau+.054*Math.sin(v*6),r=s*[.35,.264,.213,.18,.165][v*4]*(1+.091*Math.cos(5*a))
      const tint=Math.cos(a)>.34||Math.sin(a)<.32?pal[1]:pal[0]
      return [x+r*Math.cos(a)+s*.041*Math.sin(v*6),soil+s*[0,.133,.43,1.18,2.16][v*4],z+r*Math.sin(a),tint]
    })
  }
  function tree(x,z,s,far=false){
    shadow(x+.35,z-.28,1.83*s,1.19*s)
    trunk(x,z,s)
    const shades=far?['#759e71','#83ad80','#64977d']:['#8fba80','#abc380','#abc674','#80b58a','#bbcb85']
    crown(x,soil+2.56*s,z,1.3*s,1.28*s,1.26*s,pick(shades),false,far)
  }
  function shrub(x,z,s){
    shadow(x,z,1.23*s,.67*s)
    crown(x,soil+.38*s,z,.96*s,.67*s,.73*s,pick(['#79ac7a','#94bb75','#87ac72']),true)
  }
  function mushroom(x,z,s){
    shadow(x,z,.24*s,.173*s)
    oval(x,soil+.15*s,z,.089*s,.21*s,.088*s,'#ffe2bd')
    oval(x,soil+.318*s,z,.214*s,.16*s,.211*s,'#df7664')
    for(let j=0;j<4;j++){
      const a=j*Math.PI/2+.5
      oval(x+.143*s*Math.cos(a),soil+.425*s,z+.143*s*Math.sin(a),.046*s,.036*s,.046*s,'#fff1ca')
    }
  }
  for(let i=-6;i<=6;i++){
    tree(2.46*i+1,-11.64+rnd(),1.17+rnd()*.32,true)
    tree(i*2.54+.5,14.3+rnd(),1.1+rnd()*.34,true)
  }
  for(const side of [-1,1]){
    for(let i=-4;i<=4;i++)tree(side*(13.48+rnd()),i*2.65,1.13+rnd()*.4,true)
    for(let i=-3;i<=3;i++){
      if(i!==0)tree(side*(11.2+.84*rnd()),i*2.94,.84+rnd()*.31)
      if(i!==0)tree(i*3.02,side*((side>0?10.34:8.74)+.88*rnd()),.7+rnd()*.29)
    }
  }
  for(const [x,z,s] of [
    [-8.28,-5.17,1.17],[-8.25,-2.31,.78],[-8.88,3.21,.98],[-8.37,6.91,.82],
    [8.16,-5.67,.78],[8.65,4.4,.89],
    [-5.58,-6.58,.84],[.32,-7.47,1.08],[5.94,-6.87,.75]
  ])tree(x,z,s)
  for(const [x,z,s] of [
    [-7.89,1.36,.78],[-8.93,4,.84],[-8.62,6.44,1.1],[-8.1,-3.43,1.1],
    [8.15,3.41,.85],[8.18,.81,.71],[7.7,-4.27,.67],[6.75,6.1,.62],
    [-3.1,7.11,.9],[-1.48,6.94,.78],[5.99,6.98,.98],[-3.82,-6.56,.9],[3.64,-6.18,.9]
  ])shrub(x,z,s)
  for(const [x,z] of [[-8.1,3.5],[-7.61,-1.66],[8.58,2.34],[7.37,5.05],[-3.25,6.28],[3.01,-6.36]]){
    mushroom(x,z,1);mushroom(x+.31,z+.18,.64)
  }
  // Low split-rail fence around the two flower patches, open at the path.
  for(const [a,b] of [[-6.45,-2.62],[1.91,5.13]]){
    const step=(b-a)/6
    for(let i=0;i<=6;i++){
      const x=a+i*step,z=6.21+.047*Math.sin(i)
      grid(7,2,(u,v)=>{
        const r=v===1?.009:.075,ang=u*tau
        return [x+r*Math.cos(ang),soil+[0,.827,.932][v*2],z+r*Math.sin(ang),Math.cos(ang)>.1?'#ab7857':'#dca66f']
      })
    }
    for(const h of [.23,.644])grid(6,6,(u,v)=>{
      const p=u*tau,z=6.22+.047*Math.sin(v*6)
      return [a+(b-a)*v,soil+h+Math.cos(p)*.061,z+.064*Math.sin(p),Math.cos(p)>.2?'#e2ad77':'#b7855d']
    })
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(tints,3))
  geo.setIndex(faces)
  const wood=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
  root.add(wood)
  return root
}
