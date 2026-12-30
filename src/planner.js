import './planner.css'

// Keep calendar labels in the passport owner's local dates, using UTC only
// for arithmetic on the date strings. A week can span a DST or year change.
const iso=d=>d.toISOString().slice(0,10)
function shift(day,n){
  const date=new Date(day+'T00:00:00Z')
  date.setUTCDate(date.getUTCDate()+n)
  return iso(date)
}
const monday=day=>shift(day,-((new Date(day).getUTCDay()+6)%7))
const label=(day,options)=>new Date(day+'T00:00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',...options})
const short=(day,year)=>label(day,{month:'short',day:'numeric',year:year?'numeric':undefined})
const total=tasks=>tasks.filter(t=>t.done).length+'/'+tasks.length
const forDay=(plan,day)=>plan.tasks.filter(t=>t.day===day)

export function makePlanner({$,safe,show,request,self,profile,i}){
  // Track only the visible week. Never put a player's entire history into
  // the multiplayer roster or send plans with movement updates.
  let view
  const visible=v=>view===v&&v.root.isConnected
  async function read(v){
    const seq=++v.seq
    const result=await request('plan',{id:v.id,week:v.week})
    if(!visible(v)||seq!==v.seq)return
    if(result){
      v.plan=result.plan
      v.draw()
    }else if(!v.plan){
      if(v.preview)v.draw()
      else{
        v.root.innerHTML='<p>Couldn’t load these tasks.</p><button class="btn" id="retryPlan">Try again</button>'
        $('#retryPlan').onclick=()=>read(v)
      }
    }
  }
  function changed({id,week,revision}){
    if(view&&visible(view)&&view.id===id&&view.week===week&&revision>(view.plan?.revision??-1))read(view)
  }
  function mount(p){
    const root=$('#planPreview'),today=p.stats.localDate
    const v=view={root,id:p.id,week:monday(today),seq:0,preview:true,draw}
    function draw(){
      const daily=v.plan&&forDay(v.plan,today),weekly=v.plan&&forDay(v.plan,'')
      const counts=daily?'Today '+total(daily)+' · Week '+total(weekly):'View lists'
      const next=daily&&[...daily,...weekly].find(t=>!t.done)
      root.innerHTML=i('NotebookPen',23)+'<span><b>To-do lists</b><small dir="auto">'+
        safe(next?.text||(v.plan?.tasks.length?'View the whole week':'View daily and weekly tasks'))+
        '</small></span><strong>'+counts+'</strong>'+i('ChevronRight',17)
    }
    root.onclick=()=>open(p)
    draw()
    read(v)
  }
  function open(p){
    const own=p.id===self().id,today=p.stats.localDate
    const drafts=new Map()
    show('planner',own?'My to-do lists':safe(p.name)+'’s to-do lists',`
      <div class="planToolbar">
        <button id="toPassport">${i('ChevronLeft',16)} Passport</button>
        <button id="planToday">Today</button>
        <input type="date" id="planDate" aria-label="Jump to date" title="Jump to date" min="0001-01-01" max="9999-12-31">
      </div>
      <div class="planNav">
        <button id="prevWeek" title="Previous week" aria-label="Previous week">${i('ChevronLeft')}</button>
        <b id="planRange" aria-live="polite"></b>
        <button id="nextWeek" title="Next week" aria-label="Next week">${i('ChevronRight')}</button>
      </div>
      <div id="planContent"></div>
      <small class="planNote">${own?'People in your room can view these lists. Only you can edit them.':'Only '+safe(p.name)+' can change these lists.'}</small>`,'planner')
    const root=$('#planContent')
    $('#toPassport').onclick=()=>profile(p.id)
    $('#prevWeek').onclick=()=>go(shift(view.day,-7))
    $('#nextWeek').onclick=()=>{
      const next=shift(view.day,7)
      go(next.length===10?next:'9999-12-31')
    }
    $('#planDate').onchange=e=>{if(e.target.value&&e.target.validity.valid)go(e.target.value)}
    $('#planToday').onclick=()=>go(today)
    go(today)
    function go(day){
      const week=monday(day),end=week==='9999-12-27'?'9999-12-31':shift(week,6)
      $('#planDate').value=day
      $('#planRange').textContent=short(week,week.slice(0,4)!==end.slice(0,4))+' – '+short(end,true)
      $('#prevWeek').disabled=week==='0001-01-01'
      $('#nextWeek').disabled=week==='9999-12-27'
      if(view.root===root&&view.week===week&&view.plan){
        view.day=day
        view.draw()
        return
      }
      const v=view={root,id:p.id,week,day,seq:0,draw}
      root.innerHTML='<p role="status">Fetching tasks…</p>'
      read(v)
      function draw(){
        const plan=v.plan
        root.innerHTML='<div class="planDays">'+Array.from({length:7},(_,n)=>{
          const date=shift(week,n),tasks=forDay(plan,date)
          if(date.length!==10)return ''
          return `<button data-day="${date}" aria-pressed="${v.day===date}" ${date===today?'aria-current="date"':''}
            aria-label="${short(date,true)}, ${total(tasks)} done">
            ${label(date,{weekday:'short'})}<b>${Number(date.slice(-2))}</b><small>${tasks.length?total(tasks):'·'}</small></button>`
        }).join('')+'</div>'
        root.querySelectorAll('[data-day]').forEach(el=>el.onclick=()=>{
          go(el.dataset.day)
          root.querySelector('[aria-pressed=true]').focus({preventScroll:true})
        })
        section(v.day,label(v.day,{weekday:'long',month:'short',day:'numeric'}),'daily')
        section('','All week','weekly')
      }
      function section(date,title,kind){
        const rows=forDay(v.plan,date),key=date||week+'-all'
        const box=document.createElement('section')
        box.id=kind+'Tasks'
        box.innerHTML=`<h3>${title}<small aria-live="polite">${total(rows)} done</small></h3>`
        root.append(box)
        if(own){
          const form=document.createElement('form')
          form.innerHTML=`<input dir="auto" maxlength="140" autocomplete="off" required placeholder="Add a ${kind} task…" aria-label="New ${kind} task"><button class="btn green" aria-label="Add ${kind} task" title="Add ${kind} task">${i('Plus',18)}</button>`
          const input=form.querySelector('input')
          input.value=drafts.get(key)||''
          input.oninput=()=>drafts.set(key,input.value)
          form.onsubmit=e=>{
            e.preventDefault()
            if(input.value.trim())save({op:'add',day:date,text:input.value},'#'+box.id+' input',key)
          }
          box.append(form)
        }
        if(!rows.length)box.insertAdjacentHTML('beforeend','<small class="planEmpty">'+(date?'No tasks for this day yet.':'No weekly tasks yet.')+'</small>')
        for(const item of rows){
          const row=document.createElement('div')
          row.className='planItem'
          row.dataset.task=item.id
          const name=safe(item.text)
          row.innerHTML=`<label><input type="checkbox" ${item.done?'checked':''} ${own?'':'disabled'}><span dir="auto">${name}</span></label>
            ${own?`<button class="planEdit" aria-label="Edit ${name}" title="Edit">${i('SquarePen',17)}</button><button class="planRemove" aria-label="Remove ${name}" title="Remove">${i('X',17)}</button>`:''}`
          box.append(row)
          if(!own)continue
          const task=item.id
          row.querySelector('input').onchange=e=>save({op:'check',task,done:e.target.checked},'[data-task="'+task+'"] input')
          row.querySelector('.planEdit').onclick=()=>{
            row.innerHTML=`<form><input aria-label="Edit task" dir="auto" required maxlength="140" value="${name}"><button class="btn green" aria-label="Save task">${i('Check',17)}</button><button type="button" aria-label="Cancel edit">${i('X',17)}</button></form>`
            const input=row.querySelector('input')
            input.focus()
            row.querySelector('[type=button]').onclick=draw
            row.querySelector('form').onsubmit=e=>{
              e.preventDefault()
              if(input.value.trim())save({op:'edit',task,text:input.value},'[data-task="'+task+'"] .planEdit')
            }
          }
          row.querySelector('.planRemove').onclick=()=>{
            row.innerHTML=`<span dir="auto">${name}</span><button class="confirmRemove">Remove</button><button>Keep</button>`
            row.querySelector('.confirmRemove').onclick=()=>save({op:'remove',task},'#'+box.id+' input')
            row.lastChild.onclick=draw
            row.lastChild.focus()
          }
        }
      }
      async function save(change,focus,key){
        if(v.saving)return
        v.saving=true
        const toolbar=$('.planToolbar'),nav=$('.planNav')
        toolbar.inert=nav.inert=root.inert=true
        root.setAttribute('aria-busy','true')
        try{
          const res=await request('plan',{id:p.id,week,revision:v.plan.revision,...change})
          if(!visible(v))return
          if(!res){await read(v);return}
          if(key)drafts.delete(key)
          v.plan=res.plan
          draw()
        }finally{
          toolbar.inert=nav.inert=root.inert=false
          root.removeAttribute('aria-busy')
          v.saving=false
          if(visible(v))root.querySelector(focus)?.focus({preventScroll:true})
        }
      }
    }
  }
  return {mount,changed}
}
