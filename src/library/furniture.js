import * as T from 'three'
import {C,pi,tau,sides,rng,group,make,board,round,oval,hoop,beam,light,art,mat,badge,shadow,mug,bookPile,pot} from './kit.js'

const cream=C.cream, steel='#33424c',navy='#293f6c',blue='#5271b1',maple='#de985d',paper='#fff5d8'
const shades=[C.blue,C.teal,C.orange,C.pink,C.butter,navy,C.milk,C.sage]
const printKeys=['new','sky','fern','sun']
function blossoms(c,W,H){
  const random=rng(238)
  const background=c.createLinearGradient(0,0,W,H)
  background.addColorStop(0,'#87bbab')
  background.addColorStop(1,'#f9eab0')
  c.fillStyle=background;c.fillRect(0,0,W,H)
  for(let i=0;i<105;i++){
    c.fillStyle=['#527552','#5c8c6b','#35646c','#799950'][i%4]
    c.beginPath();c.ellipse(W*random(),H*random(),W*.084,H*.037,random()*5,0,tau);c.fill()
  }
  for(let i=0;i<24;i++){
    const x=W*random(),y=H*random(),w=W*(.018+random()*.026)
    for(let j=0;j<5;j++){
      c.fillStyle=['#ffd39c','#fffdd6','#eb9e99','#f8cab0','#d87577'][i%5]
      c.beginPath();c.arc(x+w*Math.sin(j*tau/5),y+w*Math.cos(j*tau/5),w*.8,0,tau);c.fill()
    }
    c.fillStyle='#ffa73a';c.beginPath();c.arc(x,y,w*.55,0,tau);c.fill()
  }
}
function chair(g,x,z,style,theme=0){
  const orange=style==='orange',wood=style==='wood'
  const tint=orange?'#de7552':wood?'#b67847':['#7aacc1','#4b777e','#cd8f5d','#af6957'][theme%4]
  shadow(g,x,z,1.57,1.47)
  for(const i of sides)for(const j of sides){
    const h=j===-1&&wood?1.22:.438
    if(orange)beam(g,[x+i*.49,.035,z+j*.42],[x+i*.38,.447,z+j*.328],.04,'#b34c35')
    else board(g,x+i*.428,h*.5+.02,z+j*.357,.097,h,.098,wood?C.oak:steel)
  }
  board(g,x,.442,z,1.05,.149,.923,tint,1)
  if(wood){
    for(const i of sides)board(g,x+i*.429,1.052,z-.378,.114,.81,.119,C.oak,1)
    board(g,x,1.236,z-.38,.98,.36,.132,maple,1)
    board(g,x,.518,z,.942,.066,.811,'#495c62',1)
  }else{
    board(g,x,.898,z-.396,1.055,.906,.19,tint,2).rotation.x=-.083
    if(orange){
      for(let i=0;i<5;i++)for(let j=0;j<3;j++)oval(g,x+(i-2)*.13,.948+j*.109,z-.304,.025,.029,.021,C.brown)
    }
  }
}
function tableLegs(g,w,d,metal=false){
  for(const i of sides)for(const j of sides)
    board(g,(w/2-.19)*i,.391,.531+(d/2-.137)*j,.117,.776,.124,metal?steel:C.oak,1)
  board(g,0,.696,.963,w-.21,.152,.068,metal?C.iron:C.brown)
}
function desk(g,o){
  const w=3.98
  for(const i of sides)chair(g,i*.91,-.52,o.orange?'orange':o.divided||o.kind==='archive'?'wood':'soft',o.theme||0)
  tableLegs(g,w,1.146,!!o.orange||!!o.divided)
  const archive=o.kind==='archive'
  const color=archive?'#ad653e':o.orange?'#e9ad80':'#eab472'
  board(g,0,.773,.51,w,.131,1.17,color,1)
  board(g,0,.741,1.093,w-.046,.037,.015,archive?C.ink:'#ab693e')
  if(o.divided||o.kind==='carrel'){
    const quiet=o.kind==='carrel'
    board(g,0,.918,1.012,3.96,.221,.18,'#9ba8a4',1)
    board(g,0,1.14,1.039,3.89,.324,.096,o.theme===2?'#356794':'#307f87',1)
    board(g,0,1.306,1.039,3.99,.028,.094,C.sky)
    for(let i=-1;i<=1;i++){
      board(g,i*1.26,.948,1.104,.341,.11,.028,C.cream)
      for(const k of sides)oval(g,i*1.26+k*.08,.958,1.12,.024,.024,.014,steel)
    }
    if(quiet)for(let i=-1;i<=1;i++)board(g,i*1.912,1.142,.47,.09,.637,1.197,'#658e9f',1)
  }else if(archive){
    board(g,0,.844,.52,3.81,.015,1.04,'#447964')
    round(g,0,.898,.56,.19,.066,C.gold)
    round(g,0,1.146,.56,.042,.548,C.gold,'leg')
    board(g,0,1.428,.573,.642,.214,.31,'#338667',2)
    light(g,0,1.339,.571,.273,.052,.126)
    bookPile(g,1.63,.845,.79,2)
  }else if(o.computer){
    for(const s of sides){
      const x=1.655*s
      board(g,x,.866,.84,.372,.055,.278,C.iron,1)
      board(g,x,1.042,.906,.068,.292,.068,C.dark)
      board(g,x,1.298,.91,.594,.429,.069,C.dark,1)
      board(g,x,1.308,.947,.533,.337,.022,C.sky)
      board(g,x,1.334,.968,.402,.06,.01,navy)
      board(g,x,1.243,.968,.192,.05,.01,cream)
    }
  }else{
    if(o.first%4)bookPile(g,-1.61,.842,.741,2,o.theme||0)
    else mug(g,1.675,.84,.848,cream)
    if(!o.orange)pot(g,0,.837,.883,.416,true,cream)
    else{
      board(g,-1.724,.875,.399,.295,.147,.252,steel)
      board(g,-1.714,.932,.43,.224,.05,.154,C.ink)
    }
  }
}
function cafeTable(g,o){
  const shade=['#db8466','#588575','#6da5b7','#f4b953'][o.theme%4]
  for(const i of sides)chair(g,i*.91,-.52,'soft',o.theme)
  round(g,0,.074,.39,.565,.13,C.iron)
  round(g,0,.41,.39,.129,.72,C.iron)
  const top=round(g,0,.77,.4,1.598,.139,'#eeb97e')
  top.scale.z=.862
  const band=round(g,0,.713,.4,1.599,.034,C.brown)
  band.scale.z=.864
  pot(g,0,.848,.842,.48,true,shade)
}
function cushion(g,x,y,z,tint,angle=0){
  const p=group(g,x,y,z,angle)
  p.rotation.z=angle*.41
  board(p,0,0,0,.552,.556,.249,tint,2)
  for(let i=0;i<5;i++){
    const a=tau*i/5
    oval(p,.093*Math.sin(a),.093*Math.cos(a),.133,.071,.081,.024,C.milk)
  }
  oval(p,0,0,.145,.065,.063,.033,C.gold)
}
function pod(g,o){
  const tint=o.theme?'#689292':'#4874b3'
  board(g,0,.278,-.51,4.63,.456,1.236,'#a4a6ad',2)
  board(g,0,1.233,-1.033,4.775,2.398,.336,'#afb0b3',2)
  board(g,0,2.417,-1.011,4.544,.056,.317,'#e3dcd2',1)
  for(const s of sides){
    board(g,s*2.247,1.231,-.059,.29,2.343,2.245,'#b7b8bd',2)
    board(g,s*2.247,2.391,-.073,.253,.054,1.942,cream,1)
    board(g,s*1.975,.752,-.321,.263,.935,1.321,tint,2)
    board(g,s*1.017,.468,-.51,1.964,.237,1.092,tint,2)
    cushion(g,s*1.739,.802,-.63,s<0?'#87bdc8':'#e7af6c',-s*.62)
  }
  // The shared display doubles as a floral screen above the backrest.
  board(g,0,1.837,-.842,1.899,1.123,.133,'#414954',1)
  art(g,0,1.855,-.767,1.77,.973,'wildflowers',blossoms)
  beam(g,[0,1.333,-.746],[0,.64,.04],.023,steel)
  board(g,0,.4,.56,.197,.74,.456,C.ink)
  board(g,0,.775,.509,3.421,.132,1.342,'#929aaa',2)
  board(g,0,.852,.871,.279,.018,.185,navy,1)
  board(g,0,.868,.871,.212,.014,.112,'#65767d')
  mug(g,1.435,.843,.815,'#fff6d9')
}
function wing(g,o){
  for(const s of sides){
    const p=group(g,s*1.11,0,-.52)
    const shade=['#aeaca9','#ed722f','#3b72b8'][((o.theme||0)+(s>0?1:0))%3]
    board(p,0,.237,0,1.778,.474,1.373,shade,2)
    board(p,0,.484,.049,1.523,.236,1.264,shade,2)
    board(p,0,1.196,-.49,1.749,2.303,.297,shade,2)
    for(const i of sides){
      board(p,i*.811,1.281,-.196,.196,2.14,.901,shade,2)
      board(p,i*.816,.692,.142,.217,.396,1.144,shade,2)
    }
    cushion(p,.515*s,.802,-.037,s===1?'#f2a166':'#88aecc',-s*.6)
    beam(p,[-.699,.49,.543],[-.699,.781,.738],.042,steel)
    beam(p,[-.699,.781,.738],[0,.781,.738],.042,steel)
    const t=round(p,0,.791,.783,.624,.092,maple)
    t.scale.z=.466
  }
}
function yellow(g){
  for(const s of sides){
    const p=group(g,s*1.1,0,-.46)
    for(const x of sides)for(const z of sides)round(p,.581*x,.192,.359*z,.046,.363,C.iron,'leg')
    board(p,0,.467,0,1.421,.327,1.028,C.butter,2)
    board(p,0,.878,-.413,1.49,1.02,.235,'#f6b731',2)
    board(p,s*.671,.793,0,.204,.746,1.051,C.butter,2)
    beam(p,[s*.42,.38,.32],[s*.42,.751,.764],.041,C.iron)
    beam(p,[s*.42,.751,.764],[0,.751,.768],.041,C.iron)
    const stand=round(p,0,.798,.77,.748,.079,C.oak)
    stand.scale.z=.467
  }
  board(g,0,.817,-.074,.91,.099,.861,C.oak,1)
  for(const i of sides)beam(g,[0,.05,.015],[.345*i,.77,.015],.061,C.dark)
  round(g,0,.056,.008,.28,.057,C.dark)
  mug(g,0,.866,.04,cream)
}
const sweeps = new Map()
function arc(g,lo,hi,depth,y,color,a=-.904,b=.904){
  const key=[lo,hi,depth,a,b].join()
  if(!sweeps.has(key)){
    const shape=new T.Shape()
    for(let j=0;j<=20;j++){
      const v=a+(b-a)*j/20
      if(j)shape.lineTo(hi*Math.sin(v),hi*Math.cos(v))
      else shape.moveTo(hi*Math.sin(v),hi*Math.cos(v))
    }
    for(let j=20;j>=0;j--){
      const v=a+(b-a)*j/20
      shape.lineTo(lo*Math.sin(v),lo*Math.cos(v))
    }
    shape.closePath()
    sweeps.set(key,new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSegments:2,bevelSize:.038,bevelThickness:.042}))
  }
  make(g,sweeps.get(key),0,y,1.608,1,1,1,color).rotation.x=-pi/2
}
function sofa(g,o){
  const col=o.theme===2?'#55a494':blue
  for(const a of [-.858,-.31,.31,.858])for(const r of [1.925,2.618]){
    round(g,r*Math.sin(a),.163,1.608-r*Math.cos(a),.043,.311,steel,'leg')
  }
  arc(g,1.815,2.729,.123,.297,navy)
  arc(g,2.468,2.73,.724,.399,col)
  for(let i=0;i<4;i++)arc(g,1.791,2.423,.16,.39,col,-.896+i*.45,-.46+i*.45)
  for(const s of sides)cushion(g,s*1.66,.809,.076,C.tea,-s*.762)
  const t=round(g,0,.778,.592,1.49,.12,maple)
  t.scale.z=.862
  for(let i=0;i<3;i++){
    const x=Math.sin(i*tau/3),z=Math.cos(i*tau/3)
    beam(g,[x*.738,.04,.61+z*.552],[x*.5,.753,.61+z*.408],.038,C.dark)
  }
  mug(g,0,.845,1.043,cream)
}
export function seating(root,item){
  const g=group(root,item.x,0,item.z,item.yaw||0)
  shadow(g,0,0,item.w+1.12,item.d+1)
  const draw={sofa,wing,yellow,pod,round:cafeTable}[item.kind]||desk
  draw(g,item)
}

const bookColors=['#575139','#a86640','#3e6877','#3d3960','#f4c87b','#ab5145','#d18a65','#644659','#a89c7b','#72907b','#93676a','#cedad5']
function bindings(c,W,H,seed,glass){
  const random=rng(10398+seed)
  c.fillStyle='#4a3229';c.fillRect(0,0,W,H)
  let x=2
  while(x<W-9){
    const w=(.03+.058*random())*W,h=H*(.63+.334*random())
    const lean=random()>.87?.102:0
    c.save()
    c.translate(x,H);c.rotate(-lean)
    c.fillStyle=glass?['#744c2e','#793c2d','#4b553d','#48444a'][Math.floor(random()*4)]:bookColors[Math.floor(random()*bookColors.length)]
    c.fillRect(0,-h,w-2,h)
    c.fillStyle=glass?'#eaab58':'#fff3c2'
    c.fillRect(.075*w,-h*.18,w*.78,h*.116)
    if(glass||random()>.24)c.fillRect(0,-h*.858,w-2,4)
    c.fillStyle='#ffede066'
    for(let j=0;j<3;j++)c.fillRect(w*.11,-h*.71+j*6,w*.68,3)
    c.fillStyle='#ffffff24';c.fillRect(0,-h,w*.162,h)
    c.restore()
    x+=w
  }
}
export function stack(g,o){
  const p=group(g,0,0,0,o.vertical?pi/2:0)
  const w=o.n*2.08,h=o.glass?3.16:2.567
  const wood=o.glass?C.walnut:'#b66c40',rail=o.glass?C.oak:'#495453'
  shadow(p,0,0,w+.92,1.84)
  board(p,0,h/2,0,w-.17,h,.085,C.brown)
  for(let j=0;j<=o.n;j++)board(p,j*2.08-w/2,h/2,0,.091,h,.846,wood,1)
  for(let j=0;j<=5;j++)board(p,0,.12+j*(h-.183)/5,0,w,.079,.902,rail)
  for(let j=0;j<o.n;j++){
    const x=(j+.5)*2.08-w/2
    for(let k=0;k<5;k++){
      const variant=(k*3+j*7+Math.round(Math.abs(o.x)))%10
      art(p,x,.119+(k+.5)*(h-.183)/5,.363,2.007,(h-.183)/5-.061,'spines'+variant+o.glass,(c,W,H)=>bindings(c,W,H,variant,o.glass),384)
    }
    if(o.glass){
      board(p,x,1.54,.427,.075,2.918,.071,C.oak)
      for(const s of sides)oval(p,x+s*.081,1.4,.49,.036,.059,.035,C.gold)
      art(p,x,1.57,.479,2.03,2.916,'glass case',(c,W,H)=>{
        c.fillStyle='#b6dfef27';c.fillRect(0,0,W,H);c.transform(1,0,-.47,1,0,0)
        c.fillStyle='#ffffff30';c.fillRect(W*.68,0,41,H);c.fillRect(W*.945,0,13,H)
      },192,true)
    }
  }
  const sign=group(p,o.vertical?-w/2-.048:0,0,o.vertical?0:.527,o.vertical?-pi/2:0)
  board(sign,0,h-.513,.02,o.vertical?.846:1.94,.303,.054,steel,1)
  badge(sign,0,h-.51,.053,o.vertical?.817:1.828,.255,o.subject,steel,cream)
  if(o.vertical){
    badge(sign,0,h-.899,.048,.614,.243,'AUC',cream,steel,true)
    board(sign,0,.299,.041,.77,.097,.024,C.brown)
  }
}
export function electronics(g,o){
  if(o.kind==='printer'){
    board(g,0,.396,0,1.245,.749,1.015,'#bfc5bc',1)
    for(let i=0;i<2;i++)board(g,0,.239+i*.29,.513,.844,.078,.052,C.iron)
    board(g,0,1.074,0,1.383,.639,1.111,C.cream,1)
    board(g,0,1.093,.557,.871,.251,.048,steel)
    board(g,0,1.009,.66,.641,.036,.512,paper)
    board(g,0,1.452,0,1.391,.113,1.082,C.dark,1)
    board(g,.121,1.577,-.162,.917,.133,.677,'#c0cccb',1)
    badge(g,0,1.309,.579,.77,.156,'PRINT')
  }else if(o.kind==='cart'){
    for(const s of sides){
      round(g,s*.529,.1,0,.112,.157,steel).rotation.x=pi/2
      board(g,s*.699,.652,0,.068,.98,.716,railColor)
    }
    for(let i=0;i<2;i++){
      board(g,0,.21+i*.536,0,1.523,.083,.795,C.teal)
      for(let n=0;n<9;n++){
        const h=.346+.108*Math.cos(n+1)
        board(g,(n-4)*.135,.254+h/2+i*.536,0,.123,h,.402,shades[(i+n)%8])
      }
    }
  }else{
    board(g,0,.483,0,8.76,.947,1.811,C.oak,1)
    for(let n=-15;n<=15;n++)board(g,n*.272,.478,.913,.23,.796,.052,n%4===0?'#b36e43':'#c37d47')
    board(g,0,1.009,0,8.89,.145,1.985,'#95512e',1)
    board(g,0,.545,.992,4.02,.704,.093,C.teal,1)
    badge(g,0,.574,1.047,3.873,.578,o.title,C.teal,C.milk)
    for(const s of sides){
      board(g,2.311*s,1.138,0,.579,.094,.288,C.iron)
      board(g,2.311*s,1.421,0,.118,.544,.091,C.iron)
      board(g,2.311*s,1.634,0,1.012,.64,.134,steel,1)
      board(g,2.311*s,1.652,.076,.929,.518,.017,C.sky)
      badge(g,2.311*s,1.674,.091,.562,.24,'AUC',C.sky,C.teal,true)
      board(g,2.311*s,1.103,-.452,.854,.069,.346,C.dark,1)
      bookPile(g,3.498*s,1.087,.13,s<0?3:2)
    }
    pot(g,0,1.079,0,.607,true,C.cream)
  }
}
const railColor='#374755'

