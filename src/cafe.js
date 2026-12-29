import * as T from 'three'
import { group, mesh, ball, box, cyl, tube, shade, glow, bake, texture } from './models'

const timber='#ac5839', oak='#cf8051', maple='#e6a265', espresso='#77412f', butter='#fff0ca', cream='#fffbeb', coral='#e87767', rose='#f59991', sage='#7eac7a', leaf='#60915d', gold='#efb353'
const tau=Math.PI*2
const unlit=(color,map=null)=>new T.MeshBasicMaterial({color,map})
const bulb=unlit('#ffffc9')
function paw(g,x,y,z,s,c) {
  ball(g,x,y-.11*s,z,.33*s,.26*s,.05,c)
  ;[-1,0,1].forEach(i=>ball(g,x+i*.31*s,y+(.29-.13*Math.abs(i))*s,z,.122*s,.158*s,.05,c).rotation.z=-i*.5)
}
function bloom(g,x,y,z,s,c) {
  for(let i=0;i<5;i++){
    const a=i*tau/5
    ball(g,x+s*Math.cos(a),y+s*Math.sin(a),z,.8*s,.8*s,.52*s,c)
  }
  ball(g,x,y,z+.04,s*.75,s*.75,s*.55,gold)
}
function pot(parent,x,y,z,s=1,color=butter,flowers=false){
  const g=group(parent,x,y,z)
  g.scale.setScalar(s)
  cyl(g,0,.26,0,.34,.25,.52,color)
  cyl(g,0,.51,0,.37,.37,.13,color)
  cyl(g,0,.58,0,.325,.325,.018,espresso)
  shade(g,0,.01,0,1.25,1.1)
  for(let i=0;i<11;i++){
    const a=i*2.4,b=group(g,0,.53,0,a)
    const l=.43-.12*Math.sin(i*3.7)
    ball(b,.24,l*.83,0,.138,l,.07,[leaf,'#91be69','#b0cd6e',sage][i%4]).rotation.z=-.34-(i%3)*.38
  }
  if(flowers) for(let i=-1;i<2;i++)bloom(g,i*.32,1.36-i*i*.19,.18,.14,[rose,cream,coral][i+1])
}
function vine(g,x,y,z,s=1){
  const v=group(g,x,y,z)
  v.scale.setScalar(s)
  for(let n=0;n<3;n++){
    const x=(n-1)*.32
    for(let j=0;j<[5,8,4][n];j++){
      const k=j%2?1:-1
      ball(v,x+.085*k+.11*Math.sin(j),-j*.18,.04*Math.cos(n+j),.12,.18,.065,[leaf,'#a5c85c',sage][(n+j)%3]).rotation.z=k*.69
    }
  }
}
function mug(g,x,y,z,c=cream) {
  cyl(g,x,y+.026,z,.229,.21,.042,c)
  cyl(g,x,y+.145,z,.15,.12,.244,c)
  cyl(g,x,y+.27,z,.126,.126,.01,espresso)
  ball(g,x,y+.28,z,.068,.009,.057,butter)
  mesh(g,new T.TorusGeometry(.073,.025,7,16),c,x+.148,y+.16,z)
}
function books(g,x,y,z,count=3){
  for(let i=0;i<count;i++){
    const b=group(g,x,y+i*.119,z,[.13,-.22,.05,.3][i%4])
    box(b,0,.06,0,.62,.114,.45,[coral,sage,gold,'#aabdcd'][i%4],.022)
    box(b,.018,.06,.004,.59,.064,.448,cream,.01)
  }
}
function frame(g,x,y,z,w,h,draw) {
  box(g,x,y,z,w+.16,h+.16,.15,timber,.06)
  box(g,x,y,z+.062,w+.08,h+.08,.08,maple)
  const map=texture(512,Math.round(512*h/w),draw)
  mesh(g,new T.PlaneGeometry(w,h),unlit('white',map),x,y,z+.108)
}
function menu(ctx,w,h){
  ctx.fillStyle='#425d50';ctx.fillRect(0,0,w,h)
  ctx.textAlign='center';ctx.fillStyle='#ffe3aa';ctx.font='bold 68px Georgia'
  ctx.fillText('Honey Café',256,86)
  ctx.font='bold 32px Nunito,Arial'
  ctx.fillText('✦    ────────    ✦',256,130)
  ;['Honey latte','Matcha','Berry cake','Butter toast'].forEach((s,i)=>{
    ctx.fillStyle='#fff7de';ctx.textAlign='left'
    ctx.fillText(s,45,180+i*48);ctx.textAlign='right';ctx.fillStyle='#ffa597'
    ctx.fillText(['♡ ♡ ♡','♡ ♡','♡ ♡ ♡','♡ ♡'][i],465,180+i*48)
  })
}
function landscape(ctx,w,h) {
  const sky=ctx.createLinearGradient(0,0,0,h)
  sky.addColorStop(0,'#92d6e9');sky.addColorStop(.76,'#fff8c9')
  ctx.fillStyle=sky;ctx.fillRect(0,0,w,h)
  function circle(x,y,r,c){ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill()}
  for(let i=0;i<3;i++)for(let j=-1;j<=1;j++)circle(60+i*202+j*45,h*(.42-.16*(i%2)),48-20*Math.abs(j),'#fffef0')
  for(let l=0;l<3;l++)for(let i=0;i<10;i++)circle(i*67-40,h*(.69+l*.11+.093*Math.cos(i*1.7+l)),80,['#bfd990','#9acb85','#87b977'][l])
  for(let i=0;i<35;i++)circle((i*121)%512,h*(.81+.16*Math.sin(i*4)),6,i%2?'#ffe599':'#fff4db')
}
function windowPane(g,x,w=2.38){
  const y=2.31,h=2.35
  frame(g,x,y,.16,w,h,landscape)
  box(g,x,y,.306,.083,h+.1,.11,butter)
  box(g,x,y+.29,.31,w+.04,.086,.12,butter)
  box(g,x,y-h/2,.38,w+.39,.145,.56,maple,.044)
  // Pleated sunshade with scalloped edging.
  const n=9
  for(let i=0;i<n;i++){
    const cx=x+((i+.5)/n-.5)*(w+.31),color=i%2?cream:rose
    box(g,cx,3.62,.41,(w+.31)/n+.01,.105,.74,color,.02).rotation.x=.48
    ball(g,cx,3.43,.72,(w+.31)/n*.5,.175,.065,color)
    box(g,cx,3.465,.72,(w+.31)/n,.13,.094,color,.016)
  }
  pot(g,x-w*.33,1.212,.41,.46,cream,true)
}
function lights(g,start,width,y) {
  const at=t=>[start+width*t,y-.46*Math.sin(t*Math.PI),.86]
  tube(g,Array.from({length:13},(_,i)=>at(i/12)),.018,espresso)
  for(let i=0;i<9;i++){
    const [x,b,z]=at((i+.5)/9)
    cyl(g,x,b-.052,z,.042,.044,.124,espresso,8)
    ball(g,x,b-.16,z,.087,.106,.087,bulb)
    glow(g,x,b-.14,z,.67)
  }
}
function walls(g) {
  function wall(span) {
    const l=span/2
    box(g,0,1.99,-.115,span,4.03,.26,'#ffdeb0',.075)
    box(g,0,.52,.041,span,1.08,.13,oak)
    for(let i=0;i<span*2;i++){
      box(g,-l+.25+i*.5,.54,.118,.472,.94,.07,i%3?maple:'#e8aa76',.016)
    }
    for(const y of [.11,1.05])box(g,0,y,.145,span,.126,.175,timber)
    box(g,0,4.03,-.09,span+.16,.19,.4,timber,.068)
    box(g,0,4.11,-.09,span+.2,.1,.42,maple)
    for(const i of [-1,1])box(g,(l-.09)*i,2.01,-.04,.23,4.07,.39,timber,.052)
  }
  const rear=group(g,0,0,-4.81)
  g=rear;wall(13.08)
  frame(rear,-4.55,2.4,.14,2.76,2.07,menu)
  for(let n=0;n<2;n++){
    const y=1.73+1.02*n
    box(g,-1.5,y,.32,2.54,.118,.6,oak)
    for(let i=0;i<4;i++){
      const x=-2.46+i*.54
      if(i===3){pot(g,x,y+.06,.4,.56,cream,n===0);continue}
      if(!n)mug(g,x,y+.06,.35,[cream,rose,sage][i])
      else {
        cyl(g,x,y+.31,.34,.2,.2,.45,[butter,'#eaad7d','#c4d597'][i])
        cyl(g,x,y+.55,.34,.21,.21,.08,timber)
        ball(g,x,y+.61,.34,.05,.05,.05,oak)
        box(g,x,y+.32,.54,.215,.125,.02,cream)
      }
    }
  }
  vine(g,-.46,2.82,.68,.79)
  for(const x of [1.48,4.58]) windowPane(g,x,2.51)
  lights(g,-6.42,6.47,4.21);lights(g,.05,6.33,4.24)
  const left=group(rear.parent,-6.4,0,0,Math.PI/2)
  g=left;wall(9.78)
  windowPane(g,-1.66,3.18)
  box(g,1.74,2.55,.135,2.06,1.95,.2,oak,.12)
  box(g,1.74,2.55,.24,1.78,1.7,.12,'#ffc7a8',.075)
  // Bear portrait.
  for(const i of [-1,1])ball(g,1.74+i*.48,2.9,.33,.222,.223,.1,timber)
  ball(g,1.74,2.48,.34,.671,.581,.184,'#c37a4e')
  for(const i of [-1,1]){
    ball(g,1.74+i*.26,2.52,.52,.054,.079,.034,espresso)
    ball(g,1.74+i*.39,2.38,.493,.115,.059,.026,rose)
  }
  ball(g,1.74,2.36,.521,.212,.169,.032,butter)
  ball(g,1.74,2.42,.553,.078,.051,.018,espresso)
  lights(g,-4.83,9.61,4.27)
  vine(g,-4.34,4.12,.34,1.58);vine(g,4,4.1,.35,1.41)
  vine(rear,6.14,4.11,.44,1.4)
}
function counter(parent){
  const g=group(parent,-3.46,0,-2.39)
  shade(g,0,.009,0,7.1,2.8,.4)
  box(g,0,.575,0,5.15,1.15,1.22,timber,.08)
  for(let i=-9;i<=9;i++)box(g,i*.265,.57,.614,.24,1.025,.08,i%3?oak:'#d88d57',.026)
  box(g,0,.117,.61,5.11,.133,.145,timber)
  box(g,0,1.156,0,5.365,.187,1.45,espresso,.091)
  box(g,0,1.235,0,5.42,.171,1.5,maple,.078)
  ball(g,0,.65,.706,.608,.422,.089,'#ffe3af')
  paw(g,0,.65,.787,.821,timber)
  // The coffee machine, pods and porcelain.
  box(g,-1.44,1.79,-.141,1.36,.93,.716,sage,.119)
  box(g,-1.44,1.69,.237,1.172,.62,.08,espresso)
  box(g,-1.44,2.079,.24,1.4,.379,.383,'#a4c3a0',.067)
  box(g,-1.44,1.392,.374,1.33,.095,.48,cream)
  for(const i of [-1,1]){
    const x=-1.44+.317*i
    mug(g,x,1.44,.4)
    cyl(g,x,1.875,.371,.071,.064,.135,espresso)
    ball(g,x,2.093,.43,.072,.072,.036,coral)
  }
  for(let i=0;i<3;i++)mug(g,-1.95+.451*i,2.266,-.076)
  pot(g,-2.31,1.32,.26,.61,cream,true)
  // Two trays of baked buns and strawberry shortcake.
  for(let n=0;n<2;n++){
    const y=1.356+.488*n
    box(g,1.27,y,.065,2.223,.105,.964,butter)
    for(let i=0;i<3;i++){
      const x=.595+i*.67
      if(n===0) {
        ball(g,x,y+.204,.18,.29,.183,.255,'#dc8236')
        for(let k=-1;k<2;k++)ball(g,x+.116*k,y+.34-.016*Math.abs(k),.184,.034,.044,.124,'#ffcd80').rotation.y=.29
      } else {
        cyl(g,x,y+.154,.11,.235,.235,.21,cream)
        cyl(g,x,y+.173,.11,.24,.24,.054,rose)
        ball(g,x,y+.322,.11,.097,.116,.097,'#ed5a54')
        ball(g,x,y+.43,.11,.062,.032,.062,leaf)
      }
    }
  }
  for(const x of [.19,2.35])for(const z of [-.38,.505])box(g,x,1.896,z,.059,1.06,.059,timber)
  box(g,1.27,2.449,.07,2.35,.135,1.084,oak)
  pot(g,2.02,2.517,.14,.48,cream)
  mug(g,-.384,1.32,.324,rose)
}
function chair(g,x,z,yaw) {
  const b=group(g,x,0,z,yaw)
  shade(b,0,.034,0,1.63,1.48)
  for(const i of [-1,1]){
    for(const j of [-1,1])box(b,i*.344,.22,j*.32,.107,.453,.107,timber)
    box(b,.38*i,.81,-.37,.114,.815,.113,oak)
  }
  box(b,0,1.076,-.394,.92,.382,.132,maple,.06)
  box(b,0,.368,0,1,.144,.943,oak,.068)
  box(b,0,.444,0,.965,.094,.88,'#f68f78',.046)
}
function table(g,x,z,w,yaw=0){
  const b=group(g,x,0,z,yaw)
  shade(b,0,.033,0,w*1.42,2.64,.28)
  for(const i of [-1,1])for(const j of [-1,1]){
    const dx=(w/2-.32)*i
    box(b,dx,.411,.49*j,.166,.81,.166,timber)
    shade(b,dx,.034,.49*j,.57,.61,.34)
  }
  box(b,0,.699,0,w-.26,.175,1.22,timber)
  box(b,0,.772,0,w,.18,1.59,'#e6a366',.088)
  for(let i=-1;i<=1;i++)box(b,0,.862,i*.368,w-.135,.003,.012,'#ca8550',0)
  pot(b,.026,.865,.17,.46,cream,true)
  mug(b,-w/2+.255,.865,.393,rose)
  books(b,w/2-.463,.865,.451,2)
}
function rug(g,x,z,w,d){
  const b=group(g,x,0,z)
  const map=texture(768,512,(ctx,W,H)=>{
    ctx.fillStyle='#ef9173';ctx.fillRect(0,0,W,H)
    for(let i=0;i<16;i++)for(let j=0;j<11;j++){
      ctx.fillStyle=(i+j)%2?'#fffae0':'#ffc4a0'
      ctx.fillRect(i*48,j*48,48,48)
    }
    ctx.lineWidth=65;ctx.strokeStyle='#fff1c9';ctx.strokeRect(0,0,W,H)
    ctx.lineWidth=13;ctx.strokeStyle='#eb9875';ctx.strokeRect(15,15,W-30,H-30)
    ctx.setLineDash([10,9]);ctx.lineWidth=3;ctx.strokeStyle='#ffefd4';ctx.strokeRect(15,15,W-30,H-30)
  })
  const r=mesh(b,new T.PlaneGeometry(w,d),new T.MeshStandardMaterial({map}),0,.022,0)
  r.rotation.x=-Math.PI/2;r.castShadow=false
  for(const i of [-1,1])for(let j=0;j<28;j++)box(b,i*w/2,.016,(j-13.5)*d/28,.31,.024,.065,butter)
}
function bookcase(g) {
  const b=group(g,4.94,0,-3.68)
  for(let j=0;j<3;j++)box(b,0,.126+j*.63,0,2.46,.126,.826,oak)
  for(let i of [-1,1])box(b,1.18*i,.785,0,.13,1.38,.827,timber)
  for(let j=0;j<2;j++)for(let i=0;i<12;i++){
    const h=.286+.174*Math.abs(Math.sin(i+j*3))
    const x=-1+i*.178
    box(b,x,.19+.63*j+h/2,.093,.156,h,.381,[sage,rose,cream,'#efb259','#92b6bd'][((i*7)+j)%5])
    box(b,x,.28+.63*j,.287,.119,.024,.013,butter,0)
  }
  pot(b,-.67,1.45,0,.719,coral,true)
  books(b,.437,1.45,0,4)
}
function planter(g,x,z,yaw,w){
  const b=group(g,x,0,z,yaw)
  box(b,0,.23,0,w,.52,.718,oak,.06)
  box(b,0,.51,0,w+.066,.119,.773,maple)
  for(let i=0;i<w*3;i++){
    const t=-w*.5+.18+i*.316
    ball(b,t,.608,.071,.335,.226+.11*Math.cos(i*2),.354,[leaf,sage,'#98b861'][i%3])
    bloom(b,t,.796+.147*Math.cos(i*1.7),.257,.096,[cream,rose,'#ffcc5d',butter][i%4])
  }
}
export function buildCafe() {
  const root=group(),seats=[
    {x:1.604,z:-.48,yaw:0},{x:3.295,z:-.48,yaw:0},
    {x:-4.685,z:2.939,yaw:Math.PI/2},{x:-4.685,z:1.279,yaw:Math.PI/2}
  ]
  const obstacles=[
    [-3.44,-3.83,5.56,1.05],[-4.75,4,.32,.67],
    [-3.465,-2.39,5.435,1.53], [2.46,.61,3.67,1.6],[-3.58,2.11,1.6,3.52],
    [4.94,-3.68,2.6,1.05],[5.73,3.9,1.4,1.4],[-5.79,4.21,1.14,1.13],
    [-2.96,4.651,3.054,.79],[5.99,2.1,.95,2.26],[1.53,4.62,2.8,.77],
    [-5.68,-.89,1.23,1.2],[.12,-4.01,1.18,1.19]
  ].map(([x,z,w,d])=>({x,z,w,d}))
  box(root,0,-.449,0,13.39,.699,10.2,timber,.279)
  box(root,0,-.24,0,13.51,.28,10.298,'#d88852',.134)
  box(root,0,-.115,0,13.38,.155,10.19,oak,.062)
  // Staggered planks with subtle wood grain.
  for(let row=0;row<16;row++){
    const z=-4.68+row*.624
    let x=-6.59
    for(let j=0;x<6.586;j++){
      const w=Math.min(j===0?1.61+(row*1.41)%3.1:4.157,6.59-x)
      const b=group(root,x+w/2,0,z)
      box(b,0,-.053,0,w-.009,.106,.617,['#edb476','#edb782','#ecad72','#f1be87','#f2b778'][(j+row*3)%5],.014)
      if(w>1.4)ball(b,.17,.001,.14*Math.sin(row+j*2),w*.15,.001,.012,'#e2a86b')
      x+=w
    }
  }
  walls(root);counter(root);bookcase(root)
  rug(root,2.46,.55,4.91,3.48)
  table(root,2.46,.61,3.67)
  table(root,-3.58,2.11,3.52,Math.PI/2)
  seats.forEach(s=>chair(root,s.x,s.z,s.yaw))
  pot(root,-5.641,0,4.03,1.38,coral)
  pot(root,-5.621,0,-.84,1.422,butter,true)
  pot(root,.12,0,-4.023,1.64,'#ee9071')
  pot(root,5.66,0,3.82,1.49,butter)
  planter(root,-2.96,4.647,0,3.04)
  planter(root,1.53,4.647,0,2.8)
  planter(root,6.06,2.02,-Math.PI/2,2.206)
  bake(root)
  return {root,seats,obstacles}
}

