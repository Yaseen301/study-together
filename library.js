// Shared by the live room, the renderer and the floor guide. Distances are
// game units, not architectural measurements. The paired seats are intentional.
export const floors = {
  aucG: { level: 'G', title: 'Garden level', short: 'Garden', color: '#bbdfba', summary: 'Garden windows, media pods & palm terrace', start:[0,-7.4], angle:.18 },
  auc: { level: 'P', title: 'Plaza level', short: 'Plaza', color: '#ffda8e', summary: 'Blue lounge, help desk & Cairo exhibition', start:[0,-6.65], angle:.14 },
  auc1: { level: '1', title: 'Quiet floor', short: 'Quiet', color: '#a4d9dc', summary: 'Writing Center, study rooms & open stacks', start:[0,-5.2], angle:.245 },
  auc2: { level: '2', title: 'Silent floor', short: 'Silent', color: '#c8cefa', summary: 'Window desks, quiet carrels & study rooms', start:[0,-5.2], angle:.205 },
  auc3: { level: '3', title: 'Rare Books', short: 'Rare Books', color: '#efbaaf', summary: 'Gerhart Reading Room, manuscripts & archives', start:[0,-5.2], angle:.22 },
}
export const floorIds = Object.keys(floors)
export const inLibrary = key => Object.hasOwn(floors,key)
export const ordinaryZones = ['cafe','garden','room','plaza','classroom','street','plot']
export const allZones = ordinaryZones.concat(floorIds)
export const limits = { x:21.34, z:14.38 }
const cache = new Map()
export function planFor(id) {
  if(!inLibrary(id)) return
  if(cache.has(id)) return cache.get(id)
  const floor = floors[id]
  const seats=[], fixtures=[], obstacles=[], landmarks=[], actions=[]
  const plan = {id, ...floor, seats, fixtures, landmarks, obstacles, actions, limits}
  const solid=(x,z,w,d)=>obstacles.push({x,z,w,d})
  const add=(kind,x,z,w,d,opts={})=>{
    const item={kind,x,z,w,d,...opts}
    fixtures.push(item)
    if(w&&d&&opts.pass!==true) solid(x,z,w,d)
    return item
  }
  const place=(title,x,z,color='#ffe4af')=>landmarks.push({title,x,z,color})
  const touch=(kind,title,x,z,h,r,opts={})=>actions.push({kind,title,x,z,h,r,...opts})
  const plant=(x,z,large=false)=>add('plant',x,z,large?1:.72,large?1:.72,{large})
  const pillar=(x,z)=>add('column',x,z,1.03,1.03)
  const stack=(x,z,subject,n=3,vertical=false,glass=false)=>{
    const width=n*2.08
    add('stack',x,z,vertical?.93:width,vertical?width:.93,{subject,n,vertical,glass})
  }
  const pair=(kind,name,x,z,opts={})=>{
    const spacing=kind==='wing'?1.11:kind==='pod'?1:kind==='yellow'?1.1:.91
    const width=({wing:4.24,pod:4.9,sofa:4.36,yellow:3.96,round:3.25,carrel:4.03})[kind]||4.03
    const depth=kind==='pod'?2.54:kind==='round'?2.67:2.28
    const yaw=opts.yaw||0
    const f=add(kind,x,z,width,depth,{...opts,name,first:seats.length})
    for(const sign of [-1,1]){
      seats.push({x:x+sign*spacing*Math.cos(yaw)-.52*Math.sin(yaw),
        z:z-.52*Math.cos(yaw)-sign*spacing*Math.sin(yaw),yaw,
        name:name+(sign<0?' A':' B'), pair:name,kind,area:opts.area||name})
    }
    return f
  }
  // The main lift serves every floor. The smaller book-clad lift on the
  // plaza is an express route to Special Collections, as in the tour.
  add('lift',-19.04,-13.8,4.47,2.31)
  touch('lift','Floor lift',-19.04,-12.54,1.75,1.72)
  if(id==='auc'||id==='auc3'){
    add('express',-14.84,-13.8,3.46,2.31)
    touch('express',id==='auc'?'Rare Books express':'Plaza express',-14.84,-12.54,1.64,1.38,{target:id==='auc'?'auc3':'auc'})
  } else {
    add('board',-14.9,-14.15,3.21,.77,{title:'AUC LIBRARY'})
    plant(-15,-12.73)
  }
  add('stairs',-10.53,-12.87,4.1,4.23)
  touch('stairs','Stairwell',-10.53,-11.52,1.38,1.78)
  place('Lifts & stairs',-14.53,-10.06,'#efcfbb')
  const wi='Window seats',co='Learning Commons'
  function corridor(){
    for(const x of [-7.57,7.57]){
      for(const z of [-10.6,-2.55,5.7,12.87])pillar(x,z)
    }
  }
  function studyRoom(x,z,title,theme=0){
    add('room',x,z,5.9,5.12,{title,theme,pass:true})
    solid(x,z-2.53,5.9,.17)
    for(const k of [-1,1])solid(x+2.85*k,z,.17,5.12)
    pair('desk',title,x,z+.03,{theme,area:'Study rooms',divided:false})
  }
  function gallery(x,z){
    add('gallery',x,z,10.4,5.52,{pass:true})
    solid(x,z-2.53,10.4,.41)
    solid(x-5.02,z,.4,5.4)
    solid(x+4.95,z-.62,.53,4.18)
    solid(x-3.98,z+1,1.35,.97)
    touch('art','Glimpses of Cairo',x,z-2.09,2.08,2.9)
    touch('book','Guest book',x-3.99,z+1,1.1,.8)
    place('Cairo gallery',x,z+.43,'#f6c9b1')
  }
  function island(x,z){
    add('model',x,z,4.45,2.54)
    touch('model','Campus model',x,z,1.15,1.69)
  }
  function help(x,z,title){
    add('help',x,z,8.83,2.04,{title})
    touch('help',title,x,z,1.03,1.75)
    add('printer',x+5.5,z,1.46,1.18)
    touch('print','Print a study card',x+5.5,z,1.2,.86)
  }
  function checkIn(){
    add('gates',0,10.44,9.4,.94,{pass:true})
    for(const x of [-4.4,-2.2,2.2,4.4])solid(x,10.44,.61,1.22)
    for(const s of [-1,1])touch('exit','World map',s*2.57,14.55,1.53,1.48)
    for(const x of [-6,6])plant(x,10.46,true)
    place('Entrance',0,12.92,'#ffdb90')
  }
  if(id==='auc'){
    corridor()
    add('signature',0,-14.56,14.9,.82)
    add('rug',0,-7.76,13.35,8.75,{pass:true,theme:'oat'})
    pair('yellow','Sunbeam',-2.76,-12.33,{area:'Blue lounge'})
    pair('yellow','Honey',2.76,-12.33,{area:'Blue lounge'})
    for(const side of [-1,1]){
      const right=side>0
      pair('sofa',right?'Iris':'Cornflower',side*3.51,-8.51,{area:'Blue lounge'})
      pair('sofa',right?'Indigo':'Bluebell',side*3.51,-4.89,{yaw:Math.PI,area:'Blue lounge'})
      pair('round',right?'Dahlia':'Daisy',side*3.72,1.02,{area:'Round tables',theme:right?1:0})
      pair('round',right?'Apricot':'Peach',side*3.72,5.97,{area:'Round tables',theme:right?2:3})
      plant(side*6.34,-12.93,true)
      add('dome',side*4.77,-10.07,0,0)
      add('dome',side*1.18,-12.19,0,0,{small:true})
    }
    place('Blue lounge',0,-6.65,'#b5d5ff')
    place('Round tables',0,3.76)
    add('directory',-7.61,2.29,1.71,.71)
    touch('lift','Library guide',-7.61,2.29,1.27,1.12)
    pair('desk','Exhibit view',-17.95,-6.84,{orange:true,area:wi})
    island(-11.99,-6.82)
    place('Campus model',-14.97,-6.25)
    gallery(-15.2,1.54)
    studyRoom(-18.43,8.32,'P015',1)
    studyRoom(-11.61,8.32,'P016',2)
    place('24-hour rooms',-15.19,12.37,'#c3dfd5')
    pair('wing','Peony',11.6,-12.2,{area:wi})
    pair('wing','Flax',17.72,-12.2,{area:wi,theme:1})
    pair('pod','Lotus',11.62,-6.88,{area:co})
    pair('pod','Poppy',17.76,-6.88,{area:co,theme:1})
    place('Screen booths',14.64,-7.26,'#fac3a1')
    help(14.18,.21,'Help desk')
    add('cart',10,-2.7,1.51,.88)
    plant(20.7,-2.56,true)
    place('Help desk',14.61,2.41,'#c7e0bc')
    pair('desk','Borrowers',11.72,6.3,{computer:true,area:'Technology'})
    pair('desk','Digital lab',18.55,6.3,{computer:true,area:'Technology'})
    pair('wing','Tangerine',11.72,11.86,{area:wi,theme:2})
    pair('wing','Skylight',18.55,11.86,{area:wi,theme:1})
    place('Tech & study',15.26,9.27,'#c4e6db')
    checkIn()
  } else if(id==='aucG'){
    corridor()
    for(let j=0;j<3;j++)pair('wing',['Cloud','Ginger','Denim'][j],(j-1)*4.8,-12.4,{theme:j,area:wi})
    for(let j=0;j<2;j++)for(const side of [-1,1]){
      pair('pod', [['Magnolia','Orchid'],['Olive','Coral']][j][+(side>0)],side*3.53,-5.12+j*4.62,{area:co,theme:j})
    }
    place('Window pods',0,-8.32,'#ffc8ac')
    place('Media booths',0,-2.57,'#a9cee0')
    for(const x of [-18.46,-11.78]){
      pair('desk',x<-15?'Aster':'Fern',x,-5.97,{area:'Accessibility Hub',computer:true})
      pair('desk',x<-15?'Lemon':'Basil',x,-1.53,{area:'Accessibility Hub',orange:true})
    }
    add('board',-15.14,-8.41,4.44,.52,{title:'Accessibility Hub'})
    place('Accessibility Hub',-15.34,-3.74,'#c4dfc3')
    help(15,-12.44,'Learning Commons')
    place('Learning desk',15.62,-10.04)
    for(const side of [-1,1]){
      const x=15.14+side*3.07
      pair('round',side<0?'Mango':'Guava',x,-6.62,{theme:3,area:co})
      pair('sofa',side<0?'Seafoam':'Mint',x,-.92,{area:'Reading nook',theme:2})
    }
    place('Reading nook',15.08,-3.85,'#bbe2d9')
    add('garden',0,9.45,43.98,11.22,{pass:true})
    for(const side of [-1,1]){
      for(const x of [9.4,19.84])add('palm',x*side,6.8,1.82,1.83)
      for(const x of [5.21,14.49])add('palm',x*side,12.32,1.73,1.73)
      pair('round',side<0?'Hibiscus':'Bougainvillea',side*14.54,6.73,{theme:2,area:'Palm terrace'})
      pair('desk',side<0?'West shade':'East shade',side*18.99,11.86,{orange:true,area:'Palm terrace'})
      pair('desk',side<0?'Lily':'Jasmine',side*9.4,11.86,{orange:true,area:'Palm terrace'})
      pair('yellow',side<0?'Sunset':'Sunrise',side*5.17,5.29,{area:'Palm terrace'})
    }
    add('pool',0,9.2,4.21,4.37)
    place('Palm terrace',0,5.23,'#c4e59a')
    place('Lotus pool',-1.27,12.05,'#91d7eb')
    touch('wish','Make a wish',0,9.2,1.23,1.84)
  } else if(id==='auc1'||id==='auc2'){
    const silent=id==='auc2'
    corridor()
    for(const side of [-1,1]){
      const name=side<0?'Garden':'Plaza'
      for(let j=0;j<4;j++){
        const x=side*3.89,z=-11.85+5.14*j
        pair(silent&&j===1?'carrel':'desk',name+' '+(j+1),x,z,{area:'Reading hall',divided:true,theme:silent?2:1})
        for(const dx of [-1.34,1.34])add('lantern',x+dx,z-.92,0,0)
      }
      plant(side*6.49,-13.46,true)
    }
    place('Reading hall',0,-8.92,'#b1dde4')
    place('Long tables',0,1.04)
    for(let j=0;j<2;j++)studyRoom(11.7+j*6.67,-10.77,(silent?'2':'1')+'0'+(j+1),j+1)
    place('Study rooms',15.16,-6.85,'#f8cbb5')
    add('board',15.19,-4.85,4.85,.63,{title:silent?'Silent Study':'Writing Center'})
    for(const x of [11.63,18.45]){
      pair('desk',x<15?'Papyrus':'Inkwell',x,-1.05,{area:silent?'Silent study':'Writing Center',computer:true})
      pair('carrel',x<15?'Reed':'Pencil',x,4.22,{area:'Carrels'})
    }
    place(silent?'Silent study':'Writing Center',15,1.71,'#cbdcb4')
    for(let j=0;j<3;j++){
      const x=-19.62+j*4.18
      stack(x,-3.69,[['Arts','History','Sciences'],['Law','Languages','Philosophy']][+silent][j],3,true)
      stack(x,5.14,[['Geography','Literature','Education'],['Music','Medicine','Design']][+silent][j],3,true)
      add('bar',x,-3.69,0,0)
      add('bar',x,5.14,0,0)
    }
    place('Open stacks',-13.54,.65,'#ffd69b')
    for(const x of [-18.43,-11.53,-3.88,3.88,11.53,18.43]){
      const k=x<0?'West':'East'
      const n=Math.abs(x)>16?'3':Math.abs(x)>8?'2':'1'
      pair(silent?'carrel':'desk',k+' vista '+n,x,11.87,{area:'Balcony',orange:!silent,theme:1})
    }
    for(const side of [-1,1]){
      add('cart',side*8.87,8.81,1.34,.89)
      stack(side*3.86,7.69,'Reference',2)
    }
    place('Balcony',0,12.14,'#e6d7ff')
  } else {
    corridor()
    for(const side of [-1,1]){
      for(let j=0;j<2;j++){
        stack(side*(1.78+3.57*j),-14,'Creswell',1,false,true)
        pair('archive',(side<0?'Nile':'Delta')+' '+(j+1),side*3.7,-9.78+j*5.17,{area:'Gerhart Reading Room'})
      }
      plant(side*6.45,-11.92,true)
      add('lantern',side*1.15,-11.81,0,0)
      add('lantern',side*5.66,-6.6,0,0)
    }
    place('Gerhart Room',0,-7.03,'#b5d49c')
    help(.1,2.1,'Research help')
    place('Research help',0,4.83)
    gallery(15.12,-11.62)
    for(let i=0;i<3;i++){
      add('display',10.86+i*4.17,-4.72,2.92,1.57,{theme:i})
      touch('folio',['Atlas','Manuscript','Papyrus'][i],10.86+i*4.17,-4.72,1.02,1.12,{theme:i})
    }
    place('Exhibition',15.1,-2.53,'#ffcc98')
    for(let j=0;j<3;j++)stack(-20.14+4.6*j,-4.72,['Creswell','Architecture','Egyptology'][j],2,true,true)
    place('Creswell Room',-15.33,-.98,'#cecab4')
    for(let j=0;j<2;j++){
      const x=-18.51+6.58*j
      pair('archive',j?'Sphinx':'Ibis',x,2.22,{area:'Creswell Room'})
      pair('carrel',j?'Lotus':'Palm',x,10.66,{area:'Archives'})
      stack(x,7.06,'Archives',2,false,true)
      studyRoom(-x,3.07,j?'Atlas Room':'Book Room',3)
      pair('archive',j?'Citadel':'Old Cairo',-x,10.66,{area:'Special Collections'})
      pair('carrel',j?'Jum’ah':'Bartlett',j?3.62:-3.62,10.66,{area:'Reading alcove'})
    }
    add('globe',0,9.5,2.03,2.03)
    place('Archives',-15.45,13.19,'#efd8bb')
    place('Book rooms',15.15,7.29,'#b3d8da')
    place('Reading alcove',0,13.19)
  }
  cache.set(id,plan)
  return plan
}

export function seatTitle(p){
  if(!p?.seat)return ''
  const n=Number(p.seat.split('-')[1])
  if(inLibrary(p.zone))return planFor(p.zone).seats[n]?.name || 'Library seat'
  return ['Honey','Cinnamon','Blossom','Acorn','Daisy','Maple'][Math.floor(n/2)]+' '+(n%2+1)
}

// A shared bookmark always points to the first seat of a pair. Coordinates
// and labels come from this plan, never from another player's message.
export function librarySpot(seat){
  if(typeof seat!=='string'||!/^auc[G123]?-(0|[1-9]\d?)$/.test(seat))return null
  const [zone,n]=seat.split('-'),index=Number(n)&~1
  const pair=planFor(zone)?.seats[index]
  if(!pair)return null
  return {zone,index,id:zone+'-'+index,pair:pair.pair}
}

export function validLocation(zone,{x,z,yaw},seat=null) {
  if(![x,z,yaw].every(Number.isFinite)||!allZones.includes(zone))return false
  if(zone==='plot'){
    if(seat==null)return Math.abs(x)<=11&&Math.abs(z)<=9
    const n=['plot-0','plot-1'].indexOf(seat)
    return n>=0&&Math.hypot(x-[-7.8,-6.2][n],z+6,yaw)<.05
  }
  if(!inLibrary(zone))return Math.max(Math.abs(x),Math.abs(z))<=12
  if(Math.abs(x)>limits.x||Math.abs(z)>limits.z)return false
  if(seat==null)return true
  const slots=planFor(zone).seats
  const index=slots.findIndex((_,i)=>seat===zone+'-'+i)
  const ref=slots[index]
  return !!ref && Math.hypot(x-ref.x,z-ref.z,yaw-ref.yaw)<.05
}
