import {planFor,floors,floorIds,inLibrary,librarySpot,seatTitle} from '../../library.js'
import {drawPrint,prints} from './collection.js'
import {icon as i,art} from '../icons.js'

// Draw directly from the same furniture and seats used for walking and seating.
function mapDrawing(plan){
  const X=x=>x*12+264,Y=z=>z*12+180
  const rect=(x,y,w,d,color,rad=3)=>`<rect x="${x-w/2}" y="${y-d/2}" width="${w}" height="${d}" rx="${rad}" fill="${color}" />`
  const dot=(x,y,r,color)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`
  const colors={stack:'#b97851',lift:'#8db3bc',express:'#a2c6c1',stairs:'#df9273',column:'#fffbec',
    wing:'#e99566',pod:'#92b7ca',round:'#efb778',carrel:'#9bb8d9',desk:'#e5ae74',archive:'#c58c63',yellow:'#fccf60',
    sofa:'#7294ce',cart:'#ddd9ba',room:'#d4e9e6',garden:'#dbe9bc',rug:'#e9d6b7',display:'#d29b6c',model:'#98bd88',
    gallery:'#eed7bd',help:'#68aca7',gates:'#d0c8b0',globe:'#7ab5b2',pool:'#8dd7e7'}
  const fixture=plan.fixtures.map(o=>{
    const x=X(o.x),y=Y(o.z),w=o.w*12,h=o.d*12,col=colors[o.kind]
    if(['plant','palm','column','globe','pool'].includes(o.kind))return dot(x,y,w*.5,col||'#92be72')
    if(!col)return ''
    if(o.kind==='stairs')return Array.from({length:7},(_,j)=>rect(x,y-21+j*7,w,6,col,1)).join('')
    if(o.kind==='stack')return rect(x,y,w,h,col,1)
    return rect(x,y,w,h,col,o.first!=null?7:4)
  }).join('')
  const seats=plan.seats.map((s,j)=>`<g><title>${s.name}</title>${dot(X(s.x),Y(s.z),5.3,'#fff7db')}</g>`).join('')
  const pins=plan.landmarks.map((p,j)=>`<g data-mark="${j}" class="mapPin"><title>${p.title}</title>${dot(X(p.x),Y(p.z),13,p.color)}
    <text x="${X(p.x)}" y="${Y(p.z)+5}" fill="#563c33" stroke="none" text-anchor="middle" font-size="16" font-weight="600">${j+1}</text></g>`).join('')
  return `<svg class="floorplan" viewBox="-2 -2 532 364" aria-label="Floor plan with numbered destinations" stroke="#9e7251" stroke-width="1.7">
    <rect width="528" height="360" rx="12" fill="#fcf0d8" stroke-width="3"/>
    <path stroke="#f0ddba" stroke-width="20" d="M264 0V360M0 180H528"/>
    ${fixture}${seats}${pins}<g id="spotPin"></g><g id="peoplePins" stroke="#fff" stroke-width="2.5" pointer-events="none"></g>
  </svg>`
}

export function makeGuide({$,all,safe,self,roster,show,close,notify,button,map,travel,meet,studyMenu,request,portrait,duration,today,getSpot,visitSpot}){
  function refreshPeople(){
    const friends=$('#libraryFriends')
    if(!friends)return
    const players=roster(),me=self().id
    const id=$('.floorTabs [aria-pressed=true]').dataset.floor,p=planFor(id)
    const here=players.filter(m=>m.zone===id)
    const pins=$('#peoplePins')
    const dots=here.map(m=>{
      let x=m.x*12+264,y=m.z*12+180
      // Keep the destination number readable when somebody is right on it.
      const nearby=p.landmarks.find(l=>Math.hypot(l.x-m.x,l.z-m.z)<1.42)
      if(nearby){
        x=nearby.x*12+264+(m.x>=nearby.x?13:-13)
        y=nearby.z*12+180+(m.id===me?-10:10)
      }
      return `<g class="position"><title>${safe(m.name)}</title>
        <circle cx="${Math.round(x)}" cy="${Math.round(y)}" r="7" fill="${m.id===me?'#ec626a':'#299379'}"/></g>`
    }).join('')
    if(pins.lastDots!==dots){pins.innerHTML=dots;pins.lastDots=dots}
    const count=$('#libraryCount'),label=here.length+' here · '+p.seats.length+' seats'
    if(count.textContent!==label)count.textContent=label
    const lines=players.filter(m=>m.id!==me).map(m=>`<button class="btn full meet" data-meet="${m.id}">${art('hearts',24)} Meet ${safe(m.name)} · ${inLibrary(m.zone)?floors[m.zone].short:'In town'}${m.seat?' · '+seatTitle(m):''}</button>`).join('')
    if(friends.lastList!==lines){
      friends.innerHTML=lines
      friends.lastList=lines
      all('[data-meet]').forEach(b=>b.onclick=()=>meet(b.dataset.meet))
    }
  }
  function spotControls(){
    const row=$('#librarySpot')
    if(!row)return
    const saved=getSpot(),seat=self().seat,here=librarySpot(seat),current=here&&saved?.id===here.id
    const pin=$('#spotPin')
    if(pin){
      pin.innerHTML=''
      if(saved&&saved.zone===$('.floorTabs [aria-pressed=true]')?.dataset.floor){
        const seats=planFor(saved.zone).seats
        const a=seats[saved.index],b=seats[saved.index+1]
        pin.innerHTML=`<g transform="translate(${264+(a.x+b.x)*6},${180+(a.z+b.z)*6})" class="mapPin">
          <title>Our spot · ${saved.pair}</title><path d="M0 8C-20-4-8-14 0-7C9-14 20-4 0 8Z" fill="#ff8b92" stroke="#863f43"/></g>`
        pin.onclick=()=>visitSpot(saved)
      }
    }
    const canVisit=saved&&!current&&!self().study
    const save=here&&!current
    row.hidden=!canVisit&&!save&&!current
    row.innerHTML=`${canVisit?button('ourSpot',art('hearts',24)+' Our spot · '+saved.pair+' · '+floors[saved.zone].short,'love'):''}
      ${save?button('saveSpot',i('Heart',17,'#fd939d')+(saved?' Move our spot to ':' Save our spot · ')+here.pair,'pin'):''}
      ${current?`<span>${art('hearts',24)} Our spot · ${saved.pair}</span><button id="unpin">Unsave</button>`:''}`
    const update=async(btn,next)=>{
      btn.disabled=true
      const result=await request('spot',{seat:next,from:saved?.id??null})
      btn.disabled=false
      if(result)notify(next?here.pair+' saved for everyone in this room':'Room bookmark removed')
    }
    if(canVisit)$('#ourSpot').onclick=()=>visitSpot(saved)
    if(save)$('#saveSpot').onclick=e=>update(e.currentTarget,seat)
    if(current)$('#unpin').onclick=e=>update(e.currentTarget,null)
  }
  function guide(id=inLibrary(self().zone)?self().zone:'auc',walk=false){
    const p=planFor(id),current=self().zone===id
    show('library','AUC Library',`<div class="floorTabs">${floorIds.map(key=>`<button data-floor="${key}" aria-pressed="${id===key}" style="--tint:${floors[key].color}"><b>${floors[key].level}</b><small>${floors[key].short}</small></button>`).join('')}</div>
      <div class="spotBar" id="librarySpot" hidden></div>
      <div class="guideTitle"><h3>${p.title}</h3><small id="libraryCount"></small></div>
      <div class="guideBody">
        <div>${mapDrawing(p)}
        <div class="planLegend"><span><em></em>You</span><span><em></em>Friends</span><span><em></em>Seats</span></div></div>
        <div class="planPlaces">
        ${p.landmarks.map((point,n)=>`<button data-mark="${n}"><b style="background:${point.color}">${n+1}</b>${point.title}</button>`).join('')}</div>
      </div>
      <div class="guideChoice">${current?`<button class="btn" id="walking" aria-pressed="${walk}">${i(walk?'Check':'MapPin',16)} ${walk?'Walk there':'Jump there'}</button><span>Tap to switch, then pick a spot.</span>`:button('levelGo','Go to '+p.title+' '+i('ArrowRight',17),'green full')}</div>
      ${p.id==='auc2'?'<p>Voice switches off on this floor. Your chat stays open.</p>':''}
      <div id="libraryFriends"></div>
      <div class="guideFooter"><button id="worlds">${art('map',26)} World map</button><button id="libHelp">${i('CircleHelp',19)} Visitor tips</button></div>`,'guide')
    spotControls()
    refreshPeople()
    all('[data-floor]').forEach(b=>b.onclick=()=>guide(b.dataset.floor,false))
    all('[data-mark]').forEach(b=>b.onclick=()=>travel(id,p.landmarks[b.dataset.mark],walk&&current))
    $('#worlds').onclick=map
    $('#libHelp').onclick=help
    if(current)$('#walking').onclick=()=>guide(id,!walk)
    else $('#levelGo').onclick=()=>travel(id)
  }
  function help(){
    show('libHelp','Welcome to AUC',`<div class="visitor">${art('auc',76)}<h3>Five floors to explore</h3>
      <p>Use the floor guide at the top left or press L. Pick a level and a numbered spot. For a stroll, switch Jump there to Walk there.</p>
      <p>Tap either chair to sit. Open a friend’s passport and tap Meet to join them. The Study menu lists every seat by name.</p>
      <p>Found a favorite table? Sit there, open this guide and choose Save our spot. Everyone in this room can return to those two seats from Map. The seats stay open to other friends.</p>
      <p>Try the lifts and stairs in the northwest corner. Tap a nearby object or press F to look closer. Visit the Cairo gallery on P, make a wish on G or print a study card at the help desk.</p>
      <p>This is our illustrated version of the library. The layout is designed for exploring together.</p></div>
      ${button('guide','Explore the library','full green') }${button('studyHere',i('BookOpen')+' Choose a study seat','full')}`)
    $('#guide').onclick=()=>guide()
    $('#studyHere').onclick=studyMenu
  }
  function stairs(){
    const n=floorIds.indexOf(self().zone)
    const options=[n+1,n-1].filter(j=>floorIds[j])
    show('stairs','Stairwell',`<p>You’re on ${floors[self().zone].title}. Which way?</p>
      ${options.map(j=>button('step'+j,(j>n?'Up':'Down')+' to '+floors[floorIds[j]].title,'green full')).join('')}
      ${button('guide','All floors','full')}`)
    for(const j of options)$('#step'+j).onclick=()=>travel(floorIds[j],{x:-10.53,z:-9.62})
    $('#guide').onclick=()=>guide()
  }
  function exhibit(n=3){
    const [title,copy]=prints[n]
    show('art','Glimpses of Cairo',`<canvas id="printArt" width="800" height="640" aria-label="${title}"></canvas>
      <div class="artControls">${button('previous',i('ChevronLeft'))}<span><h3>${title}</h3><small>Illustration ${n+1} of ${prints.length}</small></span>${button('next',i('ChevronRight'))}</div>
      <p>${copy}</p>`)
    drawPrint($('#printArt').getContext('2d'),800,640,n)
    $('#previous').ariaLabel='Previous illustration'
    $('#next').ariaLabel='Next illustration'
    $('#previous').onclick=()=>exhibit((n+prints.length-1)%prints.length)
    $('#next').onclick=()=>exhibit((n+1)%prints.length)
  }
  function note(wish){
    show('guestBook',wish?'The lotus pool':'Guest book',`<form id="noteForm">
      <label for="note">${wish?'What do you wish for?':'Leave a line for your study partner'}</label>
      <input id="note" autocomplete="off" required maxlength="180" placeholder="${wish?'One day, we’ll study here together…':'A little encouragement…'}">
      <p>Your words will go to the room chat.</p><button id="shareNote" class="btn green full">${art('hearts',24)} Send to room</button></form>`)
    $('#note').focus()
    $('#noteForm').onsubmit=async e=>{
      e.preventDefault()
      const text=$('#note').value.trim()
      if(!text)return
      if(await request('chat',{text:(wish?'✧ My AUC wish · ':'AUC guest book · ')+text})){
        close();request('emote',{kind:'heart'})
      }
    }
  }
  async function studyCard(){
    const p=self()
    show('print','A library keepsake',`<canvas id="studyCard" width="1000" height="640"></canvas>
      <p>Your own little AUC study card. Save it or print it from your photos.</p>
      ${button('downloadCard','Save study card','green full')}`)
    const canvas=$('#studyCard'),ctx=canvas.getContext('2d')
    const img=new Image()
    img.src=portrait(p.look,false,.1,p.pose||'wave')
    await img.decode()
    ctx.fillStyle='#f2c58f';ctx.fillRect(0,0,1000,640)
    ctx.strokeStyle='#9c523e';ctx.lineWidth=5;ctx.setLineDash([10,8]);ctx.strokeRect(18,18,964,604)
    ctx.fillStyle='#fff6dc';ctx.beginPath();ctx.roundRect(35,35,930,570,28);ctx.fill()
    ctx.fillStyle='#276264';ctx.font='600 50px Fredoka';ctx.fillText('AUC Library',80,116)
    ctx.font='500 29px Fredoka';ctx.fillText('Study Together   ♥   New Cairo',80,163)
    ctx.fillStyle='#724735';ctx.font='600 58px Fredoka';ctx.fillText(p.name,80,266,500)
    ctx.font='500 35px Fredoka';ctx.fillText(p.goal||'One page at a time.',80,328,490)
    ctx.font='500 35px Fredoka';ctx.fillText('Today    '+duration(today()),80,438)
    ctx.fillText('Streak   '+p.stats.streak+' days',80,499)
    ctx.font='500 27px Fredoka';ctx.fillText(new Date().toLocaleDateString(undefined,{dateStyle:'long'}),80,558)
    ctx.fillStyle='#f2d9b3';ctx.beginPath();ctx.arc(755,323,170,0,Math.PI*2);ctx.fill()
    ctx.drawImage(img,578,131,356,356)
    ctx.fillStyle='#276264';ctx.textAlign='center';ctx.fillText('★   '+p.stats.stars+' focus stars',755,558,334)
    const a=document.createElement('a')
    a.href=canvas.toDataURL('image/png');a.download='My-AUC-study-card.png'
    const btn=$('#downloadCard')
    if(btn)btn.onclick=()=>a.click()
  }
  function interact(action){
    switch(action.kind){
      case 'exit':return map()
      case 'lift':case 'model':return guide()
      case 'stairs':return stairs()
      case 'express':return travel(action.target,{x:-14.84,z:-11.15})
      case 'help':return help()
      case 'art':case 'folio':return exhibit(action.theme)
      case 'book':case 'wish':return note(action.kind==='wish')
      case 'print':return studyCard().catch(()=>notify('Please reopen the printer to try again.'))
    }
  }
  return {guide,interact,spotControls,refreshPeople}
}
