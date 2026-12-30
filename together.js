import {body, command, pack, step} from './delivery.js'
import {prizes} from './harvest.js'

// One synchronous writer per room (Node event loop or Durable Object). The
// award ledger and inventory share ONE atomic SQLite record. Never accept
// elapsed time, reward IDs, transforms or a passport identifier from clients.
export function sharedGarden(room,store,now,calendar,send){
  const key='plot:'+room.code
  let state=store.read(key)??{
    items:['plum','slab','couch'].map(kind=>pack({kind,id:'welcome-'+kind,achievement:'Welcome gift · practice together',earnedAt:0,day:''})),
    awards:0,goals:[],day:'',tz:''
  }
  const active=()=>state.items.find(i=>!i.stored&&!i.placed)
  const save=()=>store.write(key,state)
  const bodies=body()
  let next=Infinity,clock,start,end,timer,lastMove=0,lastFrame='',checkpoint=0,view=null
  // A restored delivery can be picked up by either player; stale socket
  // handles can't lock out a returning player.
  if(active())Object.assign(active(),{grabs:{},balance:1,y:0,tilt:0})
  const dayAt=t=>new Date(clock.day(t)*86400000).toISOString().slice(0,10)
  function bounds(){
    const n=Date.parse(state.day+'T00:00:00Z')/86400000
    start=clock.midnight(n);end=clock.midnight(n+1)
  }
  if(state.tz){clock=calendar(state.tz);bounds();next=0}
  const snapshot=()=>({items:state.items,goals:view})
  function calculate(time){
    const people=state.goals.map(g=>{
      const m=[...room.members.values()].find(m=>m.profile===g.profile)
      const study=m?.player.study
      const from=study?Math.max(start,study.startedAt):0
      const until=study?Math.min(end,study.seconds?study.startedAt+study.seconds*1000:end):0
      const elapsed=store.focus(g.profile,start,end,m?.active??0)+Math.max(0,Math.min(time,until)-from)
      if(until>time&&elapsed<g.target*1000)next=Math.min(next,time+g.target*1000-elapsed)
      return {name:m?.player.name??g.name,id:m?.player.id??null,target:g.target,elapsed:elapsed/1000,until}
    })
    return {tz:state.tz,day:state.day,at:time,people,complete:state.awarded===state.day}
  }
  function award(time){
    if(state.awarded===state.day||state.goals.length!==2)return
    const {people}=calculate(time)
    if(people.some(g=>g.elapsed<g.target))return
    // Flush active rows through the exact award instant for crash recovery.
    for(const m of room.members.values()){
      if(!m.active||!people.some(g=>g.id===m.player.id))continue
      const s=m.player.study
      store.save(m,Math.min(now(),s.seconds?s.startedAt+s.seconds*1000:Infinity))
    }
    const achievement=people.map(p=>p.name+' · '+(p.target/60)+' min').join(' + ')
    const rewards=prizes(state.awards,Math.random()).map((kind,n)=>pack({
      id:state.day+'-'+n,kind,day:state.day,earnedAt:time,achievement
    }))
    const updated={...state,items:state.items.concat(rewards),awards:state.awards+1,awarded:state.day}
    store.write(key,updated)
    state=updated
    send(room,'rewards',rewards)
  }
  function refresh(force=false){
    const time=now()
    if(!clock||(!force&&time<next))return
    if(time>=end){
      award(end)
      state.day=dayAt(time)
      state.goals=[]
      bounds()
      save()
    }
    next=end
    award(time)
    view=calculate(time)
    send(room,'goals',view)
  }
  function goal(m,{minutes,day}){
    if(!Number.isInteger(minutes)||minutes<1||minutes>1440)return {ok:false,error:'Choose 1–1440 whole minutes.'}
    if(!clock){
      state.tz=m.tz
      clock=calendar(state.tz)
      state.day=dayAt(now())
      bounds()
    }
    refresh()
    if(day&&day!==state.day)return {ok:false,error:'A new day has started. Reopen your goals.'}
    if(state.awarded===state.day)return {ok:false,error:'Today’s reward is yours. Choose a new goal tomorrow.'}
    const row=state.goals.find(g=>g.profile===m.profile)
    if(!row&&state.goals.length>=2)return {ok:false,error:'Two friends already picked today’s goals.'}
    const data={profile:m.profile,name:m.player.name,target:minutes*60}
    if(row)Object.assign(row,data)
    else state.goals.push(data)
    save()
    refresh(true)
    return {goals:view}
  }
  function halt(){
    clearInterval(timer)
    timer=null
  }
  function frame(){
    const b=active()
    if(!b){halt();return}
    if(now()-lastMove>90000)b.grabs={}
    let moving
    for(let n=0;n<3;n++)moving=step(b,state.items,room.members,bodies,1/60)
    const signature=[b.x,b.z,b.y,b.yaw,b.tilt,b.balance].map(x=>x.toFixed(3)).join()+JSON.stringify(b.grabs)
    if(!moving||signature!==lastFrame){
      send(room,'cargo',b)
      lastFrame=signature
      if(!moving||now()>=checkpoint){save();checkpoint=now()+2500}
    }
    if(!moving)halt()
  }
  function startMotion(){
    lastMove=now()
    if(!timer)timer=setInterval(frame,50)
  }
  function cargo(m,data){
    const result=command(state.items,m.player,data,bodies)
    if(!result.ok)return result
    const b=state.items.find(i=>i.id===data.id)
    if(b.placed)b.placedAt??=now()
    save()
    send(room,'cargo',b)
    if(!b.stored&&!b.placed&&data.op!=='deliver')startMotion()
    else halt()
    return {item:b}
  }
  function move(m){
    if(timer&&Object.values(active()?.grabs??{}).includes(m.player.id))lastMove=now()
  }
  function release(m){
    const b=active()
    if(b&&Object.values(b.grabs).includes(m.player.id)){
      b.grabs={}
      b.balance=1
      if(room.members.size<=1){b.y=b.tilt=0;halt()}
      else startMotion()
      save()
      send(room,'cargo',b)
    }
  }
  return {snapshot,refresh,goal,cargo,release,move,halt,get next(){return next}}
}
