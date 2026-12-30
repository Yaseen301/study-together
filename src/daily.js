import './daily.css'

function time(s){
  const h=Math.floor(s/3600),m=Math.floor(s%3600/60)
  if(h)return h+'h'+(m?' '+m+'m':'')
  return m?m+'m':Math.floor(s)+'s'
}
export function makeDaily({$,safe,show,button,i,request,self,roster,now,close,collection}){
  let data
  const mine=()=>data?.people.find(p=>p.id===self()?.id)
  const canJoin=()=>!data?.complete&&(!data||data.people.length<2||mine())
  function card(){
    const rows=(data?.people??[]).map(p=>({...p,done:p.elapsed+Math.max(0,Math.min(now(),p.until)-data.at)/1000}))
    if(!rows.length)return 'Set a shared focus goal'
    const sum=rows.reduce((v,p)=>v+p.target,0)
    const done=rows.reduce((v,p)=>v+Math.min(p.done,p.target),0)
    const names=rows.map(p=>`<span title="${Math.min(100,p.done/p.target*100).toFixed(1)}%"><b dir="auto">${safe(p.name)}</b> ${time(p.done)} / ${time(p.target)}</span>`)
    const bars=rows.map(p=>{
      const pct=Math.min(100,p.done/p.target*100).toFixed(1)
      return `<span style="flex:${p.target}" role="progressbar" aria-label="${safe(p.name)}’s daily focus" aria-valuenow="${pct}" aria-valuetext="${pct}% • ${time(p.done)} of ${time(p.target)}"><i style="width:${pct}%"></i></span>`
    })
    if(rows.length<2)names.push('<span>'+ (mine()?'Waiting for a partner':'Set my goal +')+'</span>')
    return `<span class="duoNames">${names.join('')}</span><span class="duoMeter">${bars.join('')}</span><span class="duoTotal">${data.complete?'♥ Goal reached':rows.length<2?'Shared focus':'Together'} · ${time(done)} / ${time(sum)}</span>`
  }
  function draw(){
    const bar=$('#duo')
    if(!bar||!self())return
    const visible=data?.people.length||roster().filter(p=>p.study).length>=2
    bar.hidden=!visible
    if(!visible&&!$('#dailyCard'))return
    const html=card()
    for(const el of [bar,$('#dailyCard')]){
      if(el&&el._rendered!==html){
        el.innerHTML=html
        el._rendered=html
      }
    }
  }
  function menu(afterSave=close){
    const goal=mine(),day=data?.day
    show('daily','Today’s shared focus',`
      <div class="dailyCard" id="dailyCard"></div>
      <p>Pick one target each. Only time on a running study clock counts. Extra minutes stay in your passport. Reach both targets to grow a plant and earn a building or decoration for Our Garden.</p>
      ${canJoin()?`<form id="dailyForm"><label for="dailyMinutes">My focus target in minutes</label>
      <input type="number" id="dailyMinutes" min="1" max="1440" step="1" value="${goal?.target/60||180}" required>
      <div class="row">${[30,60,120,180].map(n=>button('preset'+n,time(n*60))).join('')}</div>
      <button class="green btn full" id="dailySave">${goal?'Update my goal':'Set my goal'}</button></form>`:
      `<p>${data.complete?'Both targets reached! Your gifts are in the collection.':'Two friends have set their goals for today.'}</p>`}
      <p>The first two people who set goals share the day. Choose again after midnight in ${safe(data?.tz||Intl.DateTimeFormat().resolvedOptions().timeZone)}.</p>
      ${button('dailyCollection',i('Leaf')+' Garden collection','yellow full')}`)
    draw()
    $('#dailyCollection').onclick=collection
    if(!$('#dailyForm'))return
    for(const n of [30,60,120,180])$('#preset'+n).onclick=()=>$('#dailyMinutes').value=n
    $('#dailyForm').onsubmit=async e=>{
      e.preventDefault()
      const form=e.target
      const result=await request('goal',{minutes:Number($('#dailyMinutes').value),day})
      if(result&&form.isConnected)afterSave()
    }
  }
  function mount(){
    const b=document.createElement('button')
    b.type='button'
    b.id='openDaily'
    b.className='btn full dailyLink'
    b.innerHTML=i('Leaf',18,'#a7d7aa')+' '+(data?.complete?'Shared goal reached':mine()?'Daily focus · '+time(mine().target):'Shared focus goal')
    b.onclick=()=>{
      const form=$('#session'),links=$('.studyLinks')
      if(!form)return menu()
      // Keep the current subject, seat and clock settings while editing a goal.
      menu(()=>{
        show('study','Let’s study','')
        $('#panel').append(form)
        $('#panel header').after(links)
        b.innerHTML=i('Leaf',18,'#a7d7aa')+' Daily focus · '+time(mine().target)
      })
    }
    $('#panel').append(b)
  }
  return {draw,menu,mount,sync(value){data=value;draw()}}
}
