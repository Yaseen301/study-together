import { C, pi, tau, sides, rng, group, make, board, round, oval, light, beam, archBlock, art, mat, badge, shadow, pot, palm, lantern, halo } from './kit.js'

function paving(c,W,H,id) {
  const random=rng(1300)
  const pitch=W/22
  const colors=id==='auc2'?['#dfc9b1','#e3cdb6','#e4d2b6','#e7d4b6']:['#f5dfbc','#ead4b5','#f6e1bc','#f2debf']
  c.fillStyle='#c9ae91';c.fillRect(0,0,W,H)
  for(let x=0;x<22;x++)for(let z=0;z<15;z++){
    const u=x*pitch,v=z*H/15
    c.fillStyle=colors[Math.floor(random()*4)];c.fillRect(u+.45,v+.45,pitch-.9,H/15-.9)
    c.fillStyle='#fffcf45a';c.fillRect(u+.45,v,pitch,1.3)
    c.fillStyle='#69412914'
    for(let i=0;i<17;i++)c.fillRect(u+random()*pitch,v+random()*H/15,1+random()*2,1.1)
  }
  // The plaza has inlaid dark cross aisles and a woven entry mat.
  c.save();c.translate(W/2,H/2);c.scale(W/44,H/30)
  c.fillStyle=id==='auc3'?'#b6774c':'#85817a'
  for(const x of [-7.58,7.58])c.fillRect(x-.38,-15,.76,30)
  for(const z of [-9.21,3.61,9.04])c.fillRect(-22,z-.313,44,.626)
  c.fillStyle='#efd7aa'
  for(const x of [-7.58,7.58])c.fillRect(x-.036,-15,.072,30)
  for(const z of [-9.21,3.61,9.04])c.fillRect(-22,z-.031,44,.062)
  for(const x of [-7.58,7.58])for(const z of [-9.21,3.61,9.04]){
    c.save();c.translate(x,z);c.rotate(pi/4)
    c.fillStyle='#c59357';c.fillRect(-.368,-.368,.736,.736)
    c.fillStyle='#fff1ca';c.fillRect(-.21,-.21,.42,.42)
    c.restore()
  }
  if(id==='auc'){
    c.fillStyle='#ae9380';c.fillRect(-6.38,9.52,12.76,5.5)
    c.strokeStyle='#d5c6ab';c.lineWidth=.084
    for(let n=0;n<8;n++)for(let k=0;k<4;k++){
      c.strokeRect(-6.23+n*1.585,9.669+1.393*k,1.291,1.111)
      c.strokeRect(-6.04+n*1.585,9.83+1.393*k,.894,.793)
    }
  }
  c.restore()
}
function stone(c,W,H){
  const random=rng()
  c.fillStyle='#b7805b'
  c.fillRect(0,0,W,H)
  for(let j=0;j<6;j++){
    const h=H/6
    let x=0
    while(x<W){
      const w=h*(.88+random()*1.65)
      c.fillStyle=['#e7bd91','#edc9a3','#eac69b','#eac296','#dfb588','#efc899'][Math.floor(random()*6)]
      c.fillRect(x+1.25,h*j+1.2,w-2.5,h-2.4)
      c.fillStyle='#fff1c584';c.fillRect(x+1.25,h*j+1.28,w-2.5,2.51)
      for(let n=0;n<45;n++){
        c.fillStyle=n%2?'#9b633413':'#fffff22e'
        c.beginPath();c.arc(x+random()*w,j*h+h*random(),.5+random()*1.92,0,tau);c.fill()
      }
      x+=w
    }
  }
}
function glazedView(c,W,H,garden) {
  const rand=rng(7938+garden)
  const sky=c.createLinearGradient(0,0,0,H)
  sky.addColorStop(0,garden?'#8ed3e6':'#75c0da')
  sky.addColorStop(.56,'#ffefba');sky.addColorStop(1,'#dfc597')
  c.fillStyle=sky;c.fillRect(0,0,W,H)
  const circle=(x,y,r,color)=>{
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill()
  }
  for(let j=0;j<4;j++)for(let i=-2;i<3;i++)
    circle(W*(j*.322+.036*i),H*.207,H*(.116-.021*Math.abs(i)),'#fffde5')
  for(let x=0;x<W;x+=65){
    const y=H*(.44+rand()*.155)
    c.fillStyle=['#eab973','#de9b59','#f9ca86'][Math.floor(rand()*3)]
    c.fillRect(x,y,64,H-y)
    for(let k=0;k<3;k++){
      c.fillStyle='#b07647';c.fillRect(x+12+k*16,y+12,10,26)
    }
  }
  for(let j=0;j<24;j++){
    const x=rand()*W,y=H*(.46+rand()*.61)
    const green=['#82a85e','#a7bd54','#bdd66c','#709a66'][j%4]
    c.fillStyle='#976439';c.fillRect(x-6,y,12,H-y)
    for(let k=0;k<6;k++)circle(x+rand()*73-39,y+rand()*56-35,20+rand()*26,green)
  }
  if(garden){
    c.fillStyle='#efc484'
    c.fillRect(0,H*.34,W,H*.073)
    c.fillRect(0,H*.75,W,H*.076)
    for(let i=0;i<10;i++)c.fillRect(i*W/9,H*.39,W*.021,H*.39)
  }
  c.transform(1,0,-.45,1,0,0);c.fillStyle='#fffef445'
  for(let i=0;i<3;i++){
    const x=W*(.18+i*.392)
    c.fillRect(x,0,W*.063,H)
    c.fillRect(x+W*.082,0,W*.012,H)
  }
}
function backWall(g,w,h=4.82){
  board(g,0,h/2,0,w,h,.31,C.stone)
  art(g,0,h/2,.161,w,h,'tiles',stone,1024)
  board(g,0,.137,.186,w,.274,.104,'#b28864')
  board(g,0,h,.013,w+.023,.174,.44,'#b78462')
}
function windows(g,w,wide,garden){
  const n=Math.round(w/2.67),h=4.79
  board(g,0,h/2,0,w,h,.158,C.dark)
  art(g,0,h/2,.094,w,h,'glass'+garden,(c,W,H)=>glazedView(c,W,H,Number(garden)),1024)
  for(let i=0;i<=n;i++){
    const x=w*(i/n-.5)
    board(g,x,h/2,.167,.122,h,.152,C.teal)
  }
  for(const y of [.152,1.758,3.898,4.78]){
    board(g,0,y,.161,w,.133,.151,C.teal)
    board(g,0,y+.064,.165,w,.029,.157,'#6e9c8f')
  }
  if(wide){
    for(const x of [-w*.49,0,w*.49]){
      board(g,x,2.45,.311,.661,4.9,.591,C.stone)
      art(g,x,2.45,.617,.668,4.9,'narrow',stone,96)
    }
  }
  board(g,0,.056,.219,w,.16,.434,C.cream)
  board(g,0,h+.054,.013,w+.023,.174,.44,C.brown)
}
function rays(g,x,z,w,d){
  mat(g,x,.025,z,w,d,'sun path',(c,W,H)=>{
    const beam=c.createLinearGradient(0,0,0,H)
    beam.addColorStop(0,'#fffddd30');beam.addColorStop(.37,'#fff9ae56');beam.addColorStop(1,'#ffffcd06')
    c.fillStyle=beam
    c.translate(W*.17,0);c.transform(1,0,-.27,1,0,0)
    for(let i=0;i<5;i++){
      c.fillRect(i*W*.156,0,W*.148,H*.36)
      c.fillRect(i*W*.156,H*.39,W*.148,H*.61)
    }
  },256,true)
}
export function rug(g,o){
  mat(g,0,.021,0,o.w,o.d,'weave'+o.theme,(c,W,H)=>{
    const random=rng(70)
    const pale=o.theme==='oat'
    c.fillStyle=pale?'#ccb594':'#aa6c52';c.fillRect(0,0,W,H)
    c.fillStyle=pale?'#e1cdb2':'#db9d71';c.fillRect(9,10,W-18,H-20)
    c.strokeStyle=pale?'#ceb58e':'#e1b585';c.lineWidth=2;c.strokeRect(19,19,W-38,H-38)
    for(let i=0;i<19000;i++){
      c.fillStyle=random()>.47?'#fffbef2d':'#73553119';c.fillRect(random()*W,random()*H,1.3,4)
    }
  },768)
}
export function shell(root,plan){
  const id=plan.id
  // The campus edge runs well beyond the playable footprint so an overview
  // or a rotated camera still sees the palms, colonnades and courtyard paths.
  board(root,0,-1.98,0,218,.16,178,'#afbd79',0,false)
  board(root,0,-.602,0,57,.739,43,'#d6a46c',1,false)
  board(root,0,-.28,0,44.7,.56,30.7,C.sand,1,false)
  mat(root,0,.003,0,44,30,'floor'+id,(c,W,H)=>paving(c,W,H,id),1536)
  for(const s of sides){
    for(let i=0;i<13;i++){
      const x=-26+4.289*i
      board(root,x,-.254,s*17.4,4.26,.086,3.78,i%3===0?'#ecd1a8':'#efd5a1',0,false)
      if(i%2===0&&!(id==='auc'&&s===1&&i===6))palm(root,x,s*19.96,1.2+.15*(i%4))
    }
    for(let i=0;i<7;i++){
      const z=-13.29+4.414*i
      board(root,23.96*s,-.254,z,3.55,.086,4.37,i%3?'#efd5a1':'#e9c496',0,false)
      if(i%2===0)palm(root,26.3*s,z,1.37)
    }
    for(let i=0;i<25;i++){
      const x=-32+i*2.74,z=s*(23.5+Math.sin(i*1.8)*1.42)
      oval(root,x,-.12,z,2.42,1.6+.6*Math.cos(i),2.6,[C.sage,C.ivy,'#a3bd69'][i%3])
    }
    for(let i=0;i<13;i++){
      const z=-19+i*3.28
      oval(root,30.3*s,-.12,z,2.56,1.7+.5*Math.cos(i*2),2.44,i%2?C.sage:'#7f9d56')
    }
  }
  for(let i=0;i<13;i++){
    const x=-23.7+i*3.95
    board(root,x-1.88,1.37,-18.92,.43,3.54,.8,C.stone)
    archBlock(root,x,1.88,-18.92,3.83,1.81,.81,C.stone)
    board(root,x,3.693,-18.92,3.96,.16,.92,C.oak)
  }
  backWall(group(root,-15.04,0,-15),13.97)
  const view=id==='aucG'||id==='auc1'||id==='auc2'
  if(view){
    windows(group(root,-.31,0,-15),15.52,true,true)
    rays(root,.26,-11.41,15.42,7)
  }else backWall(group(root,-.3,0,-15),15.51)
  if(id==='auc3'||id==='aucG')backWall(group(root,14.73,0,-15),14.61)
  else{
    windows(group(root,14.73,0,-15),14.57,true,id==='auc')
    rays(root,15.83,-11.321,15.21,7.25)
  }
  for(const z of [-9.49,1.48,10.94]){
    const w=z>5?7.91:10.97
    windows(group(root,-22,0,z,pi/2),w,false,id==='aucG')
    board(root,21.903,.496,z,.232,.992,w,'#8ab8b6',0,false)
    board(root,21.92,1.026,z,.233,.113,w,C.teal)
    for(let i=-1;i<=1;i++)board(root,21.92,.515,z+i*w*.48,.23,1.016,.101,C.teal)
  }
  for(const s of sides){
    const w=id==='auc'?13.3:21.9
    board(root,s*(22-w/2),.17,14.962,w,.34,.285,C.stone)
    board(root,s*(22-w/2),.388,14.952,w,.102,.297,C.oak)
    for(let i=0;i<4;i++){
      const x=s*(21.63-i*(w-.6)/3)
      board(root,x,.546,14.947,.181,.621,.192,C.teal)
    }
    board(root,s*(22-w/2),.855,14.952,w,.082,.122,C.teal)
  }
  if(id==='auc3'){
    const a=group(root,0,0,-14.97)
    badge(a,0,3.91,.185,9.112,.766,'John Gerhart Reading Room',C.walnut,C.cream,true)
    for(const s of sides)lantern(a,s*5.31,3.629,.42)
    rug(group(root,0,0,-7.47),{w:12.39,d:11.292,theme:'ochre'})
  }
  for(const s of sides){
    const side=group(root,s*9.13,0,-15)
    board(side,0,2.456,.06,.527,4.976,.641,C.cream,1)
  }
}
export function signature(g){
  // Staggered recessed windows in the sandstone feature wall.
  for(let j=0;j<7;j++){
    const i=j-3,x=i*1.897,h=.527+Math.abs(i)*.623
    const wall=group(g,x,0,.042)
    const y=.115+h*.5
    board(wall,0,y,.193,1.081,h,.078,C.brown)
    board(wall,.055,y+.01,.233,.85,h-.106,.025,'#6b8072')
    board(wall,-.137,y+.022,.254,.41,h-.143,.028,'#a8b591')
    board(wall,-.381,y,.283,.056,h-.108,.057,C.teal)
    board(wall,.29,y,.275,.059,h-.101,.074,C.teal)
    board(wall,0,h+.143,.307,1.092,.082,.192,C.oak)
    board(wall,0,.138,.322,1.093,.071,.311,C.sand)
  }
  board(g,0,3.387,.054,6.34,1.132,.219,C.brown,1)
  board(g,0,3.404,.185,6.19,1.041,.145,C.tea,1)
  badge(g,0,3.399,.267,6.038,.926,'AUC   LIBRARY','#20535a',C.cream,true)
  for(const s of sides){
    lantern(g,s*5.975,3.716,.365,true)
    board(g,s*7.21,2.38,.067,.422,4.756,.757,C.sand)
    for(let j=0;j<5;j++)board(g,s*7.21,.38+j*.855,.455,.39,.047,.018,C.oak)
  }
}
function elevator(g,express,plan){
  const w=express?3.381:4.289
  board(g,0,2.071,0,w,4.16,2.224,'#bda58b')
  board(g,0,1.674,1.124,2.806,3.3,.103,C.ink)
  art(g,0,1.655,1.19,2.73,3.23,'elevator-photo',(c,W,H)=>{
    const rand=rng()
    c.fillStyle='#68584b';c.fillRect(0,0,W,H)
    for(let j=0;j<6;j++){
      let x=0
      const y=H/6*(j+1)
      while(x<W){
        const h=H/6*(rand()*.34+.552),w=rand()*36+11
        c.fillStyle=['#a99e88','#dfd3b5','#cabab2','#65594a','#bda895'][Math.floor(rand()*5)]
        c.fillRect(x,y-h,w-2,h-7)
        c.fillStyle='#6d5d4f';c.fillRect(x,y-h*.8,w-3,5);c.fillRect(x,y-h*.29,w-3,4)
        x+=w
      }
    }
    const reflection=c.createLinearGradient(0,0,W,0)
    reflection.addColorStop(0,'#ffeed13d');reflection.addColorStop(.46,'#fff8dbac')
    reflection.addColorStop(.59,'#68504430');reflection.addColorStop(1,'#ffeeee55')
    c.fillStyle=reflection;c.fillRect(0,0,W,H)
  },384)
  for(const i of [-1,0,1])board(g,i*1.34,1.669,1.208,.054,3.249,.064,steel)
  badge(g,0,3.678,1.13,2.908,.508,express?(plan.id==='auc'?'RBSCL   3':'PLAZA   P'):'LIFT    '+plan.level,'#25382d','#c2ed86')
  board(g,w*.441,1.423,1.153,.182,.509,.111,C.iron,1)
  for(const j of sides)light(g,w*.441,1.42+j*.119,1.218,.059,.057,.033,j<0?'#b6f464':'#f6da83')
}
const steel='#4a4a45'
function glazing(c,w,h){
  const wash=c.createLinearGradient(0,0,w,h)
  wash.addColorStop(0,'#7eb6c876')
  wash.addColorStop(.54,'#d4f3e86a')
  wash.addColorStop(1,'#56acba91')
  c.fillStyle=wash;c.fillRect(0,0,w,h)
  c.strokeStyle='#fff8e8a0';c.lineCap='round'
  for(const [start,end,thick] of [[.42,.68,.042],[.6,.73,.015],[.26,.37,.014]]){
    c.lineWidth=w*thick
    c.beginPath();c.moveTo(start*w,(1-start)*h*.805);c.lineTo(end*w,(1-end)*h*.805);c.stroke()
  }
}
function entrance(g){
  // Open the doors out onto the path so the entrance mat and gates stay visible.
  board(g,0,.008,4.53,16.54,.065,.51,C.sand)
  for(const s of sides){
    const wing=group(g,s*6.05,0,4.52)
    for(const x of [-2.28,0,2.28])board(wing,x,1.64,0,.143,3.33,.151,C.teal)
    for(const y of [.079,1.21,3.24])board(wing,0,y,0,4.63,.129,.145,C.teal)
    for(const k of sides){
      const pane=art(wing,0,1.67,.002*k,4.51,3.12,'teal glass',glazing,384,true)
      if(k<0)pane.rotation.y=pi
    }
    const end=group(g,s*8.56,0,4.5)
    board(end,0,1.61,0,.49,3.28,.63,C.cream,1)
    for(let i=0;i<4;i++)board(end,0,.07+i*.791,0,.52,.073,.655,C.sand)
    lantern(end,0,2.65,.48,true)
    const door=group(g,s*2.858,0,4.984,s*.476)
    for(const x of [-1,1])board(door,x,1.58,0,.131,3.16,.152,C.teal)
    for(const y of [.12,1.049,3.1])board(door,0,y,0,2.113,.157,.154,C.teal)
    for(const k of sides){
      const pane=art(door,0,1.579,.003*k,1.937,3.052,'teal glass',glazing,192,true)
      if(k<0)pane.rotation.y=pi
      for(const y of [1.015,1.739])board(door,-s*.86,y,k*.121,.226,.053,.219,C.iron)
      round(door,-s*.748,1.38,k*.216,.049,.842,C.tea,'leg')
    }
    badge(door,0,2.278,.038,1.358,.382,'WORLD MAP',C.teal,C.cream)
  }
}
function stairs(g,plan){
  const silent=plan.id==='auc1'||plan.id==='auc2'
  const quiet=plan.id==='auc'
  const copy=quiet||silent?['YOU','ARE','ABOUT','TO','ENTER',silent?'A SILENT':'A QUIET','FLOOR']:['AUC','LIBRARY','•','S T A I R S','','','']
  for(let i=0;i<7;i++){
    const z=1.797-i*.558,h=(i+1)*.296
    board(g,0,h/2,z,3.367,h,.561,silent?'#963f37':C.cream)
    board(g,0,h,z,3.394,.061,.592,'#baa58d')
    if(copy[i])badge(g,0,h-.141,z+.282,3.31,.239,copy[i],silent?'#90352c':'#ecd6aa',silent?C.milk:C.ink)
  }
  for(const s of sides){
    const rail=group(g,s*1.738,1.515,.076,s*pi/2)
    for(const k of sides){
      const panel=art(rail,0,0,.006*k,4.171,.933,'stair glass',(c,W,H)=>{
        glazing(c,W,H)
        c.strokeStyle='#fffcda99';c.lineWidth=4;c.strokeRect(3,3,W-6,H-6)
      },384,true)
      panel.rotation.z=s*.467
      if(k<0)panel.rotateY(pi)
    }
    for(let i=0;i<4;i++)round(g,s*1.746,1.071+i*.572-.553,1.86-i*1.166,.043,1.187,steel,'leg')
    beam(g,[s*1.746,1.046,1.98],[s*1.746,2.966,-1.827],.077,steel)
    board(g,s*1.857,1.555,-1.877,.281,3.113,.283,C.cream)
    for(let j=0;j<3;j++){
      const y=.172+.58*j,z=1.1-1.16*j
      board(g,s*1.78,y,z,.23,.35,.424,C.gold)
      light(g,s*1.778,y+.173,z,.14,.071,.164)
    }
  }
  board(g,0,3.061,-1.938,3.327,2.125,.088,C.brown)
  board(g,0,3.103,-1.88,3.117,1.934,.087,'#578b86')
  badge(g,0,3.287,-1.829,2.432,.494,'Stairs',C.teal,cream)
}
const cream=C.cream
export function structure(g,o,plan){
  switch(o.kind){
    case 'lift':case 'express':return elevator(g,o.kind==='express',plan)
    case 'stairs':return stairs(g,plan)
    case 'column':
      shadow(g,0,0,1.88,1.77)
      round(g,0,1.931,0,.463,3.794,'#ffefd4')
      round(g,0,3.858,0,.541,.118,'#efcca4')
      round(g,0,.152,0,.521,.31,'#dec3a6')
      round(g,0,.063,0,.548,.098,'#867468')
      board(g,0,.24,.516,.293,.154,.041,C.cream)
      for(const x of [-.068,.068])oval(g,x,.247,.539,.03,.034,.014,C.iron)
      break
    case 'board':
      board(g,0,1.25,0,o.w,.137,.213,C.ink)
      for(const x of sides)board(g,x*o.w*.41,1.097,0,.088,2.195,.105,C.iron)
      board(g,0,2.02,0,o.w,.959,.205,C.brown,1)
      badge(g,0,2.024,.115,o.w-.14,.791,o.title,C.teal,C.cream)
      break
    case 'gates':
      entrance(g)
      for(const x of [-4.4,-2.2,2.2,4.4]){
        board(g,x,.654,0,.579,1.305,1.147,'#939d9b',2)
        board(g,x,.817,0,.6,.088,1.162,steel)
        board(g,x,1.326,.096,.35,.06,.528,C.dark,1)
        board(g,x,1.363,.246,.23,.038,.119,'#aedf76')
        board(g,x,.51,.557,.094,.957,.026,'#d6dfce')
      }
      mat(g,0,.018,1.873,5.95,1.495,'entry seal',(c,w,h)=>{
        c.fillStyle=C.teal;c.fillRect(0,0,w,h)
        c.lineWidth=5;c.strokeStyle='#ffd089';c.strokeRect(12,11,w-24,h-22)
        c.font='bold 52px Georgia';c.fillStyle='#fff2c5';c.textAlign='center';c.fillText('AUC  LIBRARY',w/2,h*.626)
      })
      break
    case 'directory':
      board(g,0,1.185,0,1.414,2.271,.178,C.walnut,1)
      for(let j=0;j<5;j++)badge(g,0,2.04-j*.379,.094,1.327,.364,['3   Rare Books','2   Silent','1   Quiet','P   Plaza','G   Garden'][j],['#9c5643',C.cobalt,C.teal,C.clay,'#69904d'][j],cream)
      break
    case 'room':
      board(g,0,1.363,-2.462,5.868,2.726,.168,'#a6c5c7')
      for(const side of sides){
        board(g,side*2.801,.67,0,.118,1.345,5.111,'#a8c7cf')
        board(g,side*2.801,1.374,0,.134,.089,5.129,C.teal)
        for(const z of [-2.452,0,2.464])board(g,side*2.801,.73,z,.118,1.414,.145,C.teal)
      }
      for(const x of [-2.811,0,2.811])board(g,x,1.422,-2.376,.148,2.827,.162,C.teal)
      board(g,0,2.803,-2.39,5.898,.134,.154,C.teal)
      board(g,0,1.2,-2.378,5.891,.116,.175,C.teal)
      board(g,0,1.86,-2.264,3.083,1.056,.175,C.walnut,1)
      badge(g,0,1.868,-2.168,2.961,.881,o.title,C.teal,C.cream)
      break
    case 'bar':
      board(g,0,3.45,0,.145,.175,6.244,C.dark,0,false)
      light(g,0,3.386,.022,.15,.088,6.225,C.cream,'board')
      break
  }
}

