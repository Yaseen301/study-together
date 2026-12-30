import './learning.css'
import { icon } from './icons.js'
import { subjects, tracks, totals, trackOf, updateLearning, identity, initialLearning } from '../learning.js'

const list = p => p?.learning?.items || []
const label = t => t.total ? `${t.done}/${t.total} · ${t.remaining} left · ${t.percent}%` : 'No entries yet'
const meter = t => `<span class="lo-meter" aria-hidden="true"><span style="width:${t.percent || 0}%"></span></span>`
const sortCode = new Intl.Collator('en',{numeric:true,sensitivity:'base'})

// Accept a JSON export or a tab-separated spreadsheet selection. No PDF,
// document or spreadsheet is ever uploaded to a file service.
export function parseRows(value) {
  const source = value.trim()
  if (/^[[{]/.test(source)) {
    const data = JSON.parse(source)
    return Array.isArray(data) ? data : data.items
  }
  const lines = source.split(/\r?\n/).filter(line => line.trim())
  if (/^subject\t/i.test(lines[0])) lines.shift()
  return lines.map((line,i) => {
    const cols = line.split('\t').map(col => col.trim())
    if (cols.length < 5 || cols.length > 7) throw Error(`Check the columns on row ${i+1}. Use tabs between cells.`)
    const [subject,grade,semester,code,title,details,required] = cols
    return {subject,grade:Number(grade),semester:Number(semester),code,title,details,
      required:!required ? undefined : /^(true|yes|required|1)$/i.test(required)}
  })
}

export function makeLearning({$,safe,show,notify,request,roster,self,profile,studyMenu}) {
  let playerID, source, track, subject, partnerID, lastVersion, busy
  const player = () => roster().find(p=>p.id===playerID)
  const partner = () => roster().find(p=>p.id===partnerID && p.id!==playerID) || roster().find(p=>p.id!==playerID)
  const own = () => playerID === self()?.id
  const version = () => JSON.stringify(roster().map(p => [p.id,p.name,p.learning?.revision]))
  const btn = (id, text, cls='') => `<button type="button" class="btn ${cls}" id="${id}">${text}</button>`
  const options = (items,selected) => items.map(value => `<option ${value===selected?'selected':''}>${safe(value)}</option>`).join('')
  const hint = 'Counts are provisional. Check each entry against your 2026–27 school materials. TOC and URT are separate exams. Checklist progress does not predict grades.'

  function mount(id,from) {
    playerID = id
    source = from
    const p = player()
    const t = totals(list(p))
    const label = t.total ? `${t.done}/${t.total} · ${t.percent}% · Provisional` : 'Grade 12 · Inventory'
    $('#panel').insertAdjacentHTML('beforeend',btn('learningOpen',`${icon('GraduationCap',21,'#b8dfc9')} Learning outcomes <small>${label}</small>${icon('ChevronRight',16)}`,'full'))
    $('#learningOpen').onclick=()=>{
      track = 'lo'
      subject = list(p).find(row=>trackOf(row)===track)?.subject || subjects[0]
      partnerID = own() ? partner()?.id : self().id
      // Leave unsaved Study settings intact when coming back to the menu.
      const fields = [...document.querySelectorAll('#session input,#session select')].map(el=>[el.id,el.value])
      const choices = [...document.querySelectorAll('#session button.selected')].map(el=>[el.parentNode.id,el.dataset.key])
      show('learning','Learning outcomes','<div id="loView"></div>','large')
      $('#loView').addEventListener('click',e=>{
        if (!e.target.closest('#loBack')) return
        if (source==='profile') return player() ? profile(playerID) : profile(self().id)
        studyMenu()
        for (const [id,value] of choices) $(`#session #${id} button[data-key="${value}"]`)?.click()
        for (const [id,value] of fields) {
          const field = $('#session #'+id)
          if (field && (field.tagName!=='SELECT' || [...field.options].some(o=>o.value===value&&!o.disabled))) field.value=value
        }
      })
      render()
    }
  }
  function stats(p, area) {
    const t = totals(list(p),track,area)
    return `<span class="lo-stat">${label(t)}${meter(t)}</span>`
  }
  function comparison(p,other) {
    return `<section id="loOverall" aria-live="polite">${[p,other].filter(Boolean).map(who=>
      `<div><b>${safe(who.name)}${who.id===self().id?' · You':''}</b>${stats(who)}</div>`).join('')}</section>`
  }
  function entries(p) {
    const rows = list(p).map((row,index)=>({row,index})).filter(({row})=>trackOf(row)===track&&row.subject===subject)
    if (!rows.length) return `<p class="lo-empty">${track==='inventory'?'Only required Grade 10 and 11 topics belong here.':track==='unit'?'Track required language units or topics without official codes.':'No required Grade 12 LOs entered for '+subject+'.'} ${own()?'Add an entry or import a checklist.':'This player can update their own list.'}</p>`
    return [12,11,10].map(grade=>[1,2].map(term=>{
      const matches = rows.filter(({row})=>row.semester===term&&row.grade===grade)
      matches.sort((a,b)=>sortCode.compare(a.row.code,b.row.code))
      if (!matches.length) return ''
      return `<h4>${grade===12?'':'Grade '+grade+' · '}Semester ${term}</h4>`+matches.map(({row,index})=>
        `<div class="lo-entry">
          <input class="lo-check" type="checkbox" data-index="${index}" aria-label="${safe(row.code+' '+row.title)}" ${row.done?'checked':''} ${own()?'':'disabled'}>
          <details data-row="${index}"><summary><span>${row.code?`<b>${safe(row.code)}</b> `:''}<bdi>${safe(row.title)}</bdi>${row.historical?' <small>Historical</small>':''}</span></summary>
          <p dir="auto">${safe(row.details||'No extra details yet.')}</p></details>
          ${own()?`<button type="button" title="Edit topic" aria-label="Edit ${safe(row.title)}" data-edit="${index}">${icon('SquarePen',17)}</button>`:''}
        </div>`).join('')
    }).join('')).join('')
  }

  function render(keepScroll = false) {
    const view = $('#loView')
    if (!view) return
    const panel = $('#panel'), scroll = panel.scrollTop
    const open = [...view.querySelectorAll('[data-row][open]')].map(el=>el.dataset.row)
    const focus = document.activeElement?.dataset?.index ?? view.dataset.check
    delete view.dataset.check
    const p = player(), other = partner()
    lastVersion = version()
    const back = btn('loBack',icon('ChevronLeft',16)+(source==='study'?' Study':' Passport'))
    if (!p) {
      view.innerHTML = back+'<p>This friend has left. You can compare again when they return.</p>'
      return
    }
    const otherPlayers = roster().filter(who=>who.id!==playerID)
    view.innerHTML = `
      <div class="lo-tools">${back}<small>Egypt · STEM Scientific Mathematics · 2026–27</small></div>
      <p class="lo-source">Provisional counts · Started from older science and maths PDFs. Verify codes, semesters and required topics for 2026–27.</p>
      <div class="choices">${Object.entries(tracks).map(([id,name]) => `<button type="button" data-track="${id}" aria-pressed="${id===track}" class="${id===track?'selected':''}">${name}</button>`).join('')}</div>
      <div class="lo-tools"><b>Provisional · ${tracks[track]}</b>${otherPlayers.length>1?`<select id="loOther" aria-label="Compare with">${otherPlayers.map(who=>`<option value="${safe(who.id)}" ${who===other?'selected':''}>${safe(who.name)}</option>`).join('')}</select>`:''}</div>
      ${comparison(p,other)}
      <div class="lo-body"><section><div class="lo-subjects">${subjects.map(area=>
        `<button type="button" data-area="${area}" aria-pressed="${area===subject}"><b>${area}</b>${stats(p,area)}</button>`).join('')}</div></section>
        <section class="lo-paper">
          <h3>${subject}</h3>
          ${[p,other].filter(Boolean).map(who=>`<div class="lo-substat">${safe(who.name)} ${stats(who,subject)}</div>`).join('')}
          ${own()?`<div class="lo-tools">${btn('loAdd',icon('Plus',17)+' Add '+(track==='lo'?'LO':'topic'),'green')}${btn('loImport','Import')}${btn('loExport','Export')}</div>`:''}
          ${subject==='Mathematics'?'<p>Include Statistics here when your school requires it.</p>':''}
          ${entries(p)}
        </section>
      </div>
      <p>${hint} ${other?'Each bar uses that passport’s own list.':'Invite your study partner to compare progress.'}</p>`
    view.querySelectorAll('[data-track]').forEach(b=>b.onclick=()=>{
      track = b.dataset.track
      subject = list(p).find(row=>trackOf(row)===track)?.subject || (track==='unit'?'Arabic':subjects[0])
      render()
    })
    view.querySelectorAll('[data-area]').forEach(b=>b.onclick=()=>{
      subject=b.dataset.area
      render(true)
      if (matchMedia('(max-width:620px)').matches) $('.lo-paper').scrollIntoView({block:'nearest'})
    })
    if ($('#loOther')) $('#loOther').onchange=e=>{partnerID=e.target.value;render(true)}
    if (own()) {
      $('#loAdd').onclick=()=>edit()
      $('#loImport').onclick=()=>importList()
      $('#loExport').onclick=()=>download(p)
      view.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>edit(Number(b.dataset.edit)))
      view.querySelectorAll('.lo-check').forEach(b=>b.onchange=()=>submit({action:'check',index:Number(b.dataset.index),done:b.checked},true))
    }
    if (keepScroll) {
      for (const index of open) {
        const el = view.querySelector(`[data-row="${index}"]`)
        if (el) el.open=true
      }
      if (focus) view.querySelector(`[data-index="${focus}"]`)?.focus({preventScroll:true})
    }
    panel.scrollTop=keepScroll?scroll:0
  }

  async function submit(change,keep=false,first) {
    if (busy || !own()) return
    const view=$('#loView')
    const data = {revision:self().learning?.revision||0,...change}
    const preview = updateLearning(self().learning,data)
    if (!preview.learning) return notify(preview.error)
    busy=true
    if (change.action==='check') view.dataset.check=String(change.index)
    const controls = [...view.querySelectorAll('button:not(:disabled),input:not(:disabled)')]
    controls.forEach(b=>b.disabled=true)
    const response=await request('learning',data)
    controls.forEach(b=>b.disabled=false)
    busy=false
    if (view!==$('#loView')) return
    if (response && first) {
      track=trackOf(first)
      subject=first.subject
    }
    if (response || keep) render(keep)
  }

  function edit(index) {
    const row = list(self())[index]
    const inv = track==='inventory'
    const coded = track==='lo'
    const revision = self().learning?.revision || 0
    $('#loView').innerHTML = `<form id="loEdit">
      <h3>${row?'Edit':'Add'} · ${tracks[track]}</h3>
      <div class="row">
        <label>Subject<select id="loSubject">${options(subjects,subject)}</select></label>
        <label>Semester<select id="loTerm">${options([1,2],row?.semester)}</select></label>
      </div>
      ${inv?`<label>Grade<select id="loGrade">${options([10,11],row?.grade)}</select></label>`:''}
      ${coded||inv?`<label>Official LO code ${inv?'(optional)':''}<input id="loCode" maxlength="36" value="${safe(row?.code)}" ${coded?'required':''}></label>`:''}
      <label>Topic name<input dir="auto" maxlength="120" id="loTitle" required value="${safe(row?.title)}"></label>
      <label>Details (optional)<textarea dir="auto" maxlength="450" id="loDetails" rows="3">${safe(row?.details)}</textarea></label>
      ${inv?'<label class="lo-tick"><input type="checkbox" id="loRequired" required> I’ve checked that this Inventory topic is required.</label>':''}
      ${row?.historical?'<label class="lo-tick"><input type="checkbox" id="loHistorical" checked> Keep the historical reference label</label>':''}
      <p>Room members can see your checklist. ${row?.done?'Changing the code, grade, subject or unit identity resets this check.':''}</p>
      <div class="lo-tools">${btn('loCancel','Cancel')}${row?btn('loRemove','Remove'):''}<button class="btn green" id="loSave" type="submit">Save</button></div>
    </form>`
    $('#panel').scrollTop=0
    $('#loCancel').onclick=()=>render()
    if (row) $('#loRemove').onclick=()=>{
      if (confirm('Remove this entry and its check from your list?')) submit({action:'remove',index,revision})
    }
    $('#loEdit').onsubmit=e=>{
      e.preventDefault()
      const item={subject:$('#loSubject').value,grade:Number($('#loGrade')?.value||12),semester:Number($('#loTerm').value),
        code:$('#loCode')?.value.trim()||'',title:$('#loTitle').value,details:$('#loDetails').value,
        required:!inv||$('#loRequired').checked,historical:!!$('#loHistorical')?.checked}
      if (coded&&!item.code) return notify('Use Units & topics for entries without official codes.')
      submit(row?{action:'edit',item,index,revision}:{action:'merge',items:[item],revision},false,item)
    }
  }

  function download(p) {
    const items = list(p).map(({done,...row})=>row)
    const link = document.createElement('a')
    link.href=URL.createObjectURL(new Blob([JSON.stringify(items,null,2)],{type:'application/json'}))
    link.download='stem-checklist.json'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),1000)
  }

  function importList() {
    const other=partner()
    const existing = new Set(list(self()).map(identity))
    const reference = initialLearning().items
    const catalog = reference.map((item,i)=>({item,i})).filter(({item})=>!existing.has(identity(item)))
    const view=$('#loView')
    view.innerHTML=`<h3>Import required topics</h3>
      <p>Merge into your own checklist. Existing checks stay yours. Everyone in the room can see your topics and details.</p>
      ${list(other).length?btn('loCopy','Preview '+safe(other.name)+'’s list','green full'):''}
      <label>Open a JSON or TSV file<input id="loFile" type="file" accept=".json,.tsv,.txt"></label>
      <label>Or paste rows from a spreadsheet<textarea id="loPaste" rows="3" spellcheck="false" placeholder="Subject    Grade    Semester    Code    Title    Details    Required"></textarea></label>
      <p>Separate columns with tabs. Use grades 10–12 and semester 1 or 2. Leave the code blank for an uncoded unit. For Inventory you must put “yes” in column seven.</p>
      <label class="lo-tick"><input type="checkbox" id="loReplace"> Replace historical entries for the subjects in this file</label>
      <p>Use replacement only for complete Grade 12 subject lists. Only matching codes and titles keep their checks.</p>
      ${btn('loPreview','Preview rows','green')}
      ${catalog.length?`<details class="lo-old"><summary>Older references · Verify each code first</summary>
      <p>These archived topics may have changed since 2015–23. Select only those you have verified against 2026–27 materials.</p>
      <div>${subjects.slice(0,4).map(area=>{
        const rows = catalog.filter(({item})=>item.subject===area)
        if (!rows.length) return ''
        return `<h4>${area}</h4>`+rows.map(({item,i})=>`<label class="lo-tick"><input type="checkbox" value="${i}"> S${item.semester} · ${safe(item.code)} · ${safe(item.title)}</label>`).join('')
      }).join('')}</div>${btn('loOldPreview','Preview selected','full')}</details>`:''}
      <div id="loReview" aria-live="polite"></div>${btn('loCancel','Back to my list','full')}`
    $('#panel').scrollTop=0
    const review=$('#loReview')
    $('#loCancel').onclick=()=>render()
    function preview(rows,replace=false) {
      if (view!==$('#loView')) return
      const revision = self().learning?.revision || 0
      const data = {action:replace?'replaceHistorical':'merge',items:rows,revision}
      const result=updateLearning(self().learning,data)
      if (!result.learning) {
        review.textContent=result.error
      } else if (new TextEncoder().encode(JSON.stringify(data)).length>58000) {
        review.textContent='Import a smaller batch at a time.'
      } else {
        const replaced = new Set(rows.filter(row=>trackOf(row)==='lo').map(row=>row.subject))
        const removed = replace?list(self()).filter(row=>row.historical&&trackOf(row)==='lo'&&replaced.has(row.subject)):[]
        const additions = result.learning.items.slice(list(self()).length-removed.length)
        const inventory = additions.filter(item=>item.grade<12)
        review.innerHTML=`<b>${additions.length} new · ${rows.length-additions.length} duplicates</b>
        ${replace?`<p>Replacing ${removed.length} historical entries in ${safe([...replaced].join(', '))}. Grade 12 progress will be ${label(totals(result.learning.items))}.</p>`:''}
        <div>${additions.map(item=>`<p>G${item.grade} · ${item.subject} · S${item.semester} · ${safe(item.code)} ${safe(item.title)}${item.historical?' (historical)':''}</p>`).join('')}</div>
        ${inventory.length?`<label class="lo-tick"><input id="loRequired" type="checkbox"> All ${inventory.length} selected Inventory topics are required for me.</label>`:''}
        ${btn('loMerge',replace?'Confirm replacement':'Merge required entries','green full')}`
        $('#loMerge').onclick=()=>{
          if (inventory.length&&!$('#loRequired').checked) return notify('Confirm the Inventory topics are required first.')
          submit(data,false,additions[0])
        }
      }
      review.scrollIntoView({block:'nearest'})
    }
    if ($('#loCopy')) $('#loCopy').onclick=()=>preview(list(other))
    if ($('#loOldPreview')) $('#loOldPreview').onclick=()=>preview([...view.querySelectorAll('.lo-old input:checked')].map(b=>reference[b.value]))
    $('#loFile').onchange=async e=>{
      const file=e.target.files[0]
      if (!file) return
      if (file.size>160000) return notify('Choose a smaller JSON or TSV file.')
      try {
        const content=await file.text()
        if (view!==$('#loView')) return
        $('#loPaste').value=content
        $('#loPreview').click()
      } catch {notify('Could not read that file. Try pasting the rows.')}
    }

    $('#loPaste').oninput=()=>review.replaceChildren()
    $('#loReplace').onchange=()=>review.replaceChildren()
    if ($('.lo-old')) $('.lo-old').onchange=()=>review.replaceChildren()
    $('#loPreview').onclick=()=>{
      try {preview(parseRows($('#loPaste').value),$('#loReplace').checked)}
      catch (error) {review.textContent=error instanceof SyntaxError?'Check the JSON formatting or paste tab-separated rows.':error.message}
    }
  }

  function sync() {
    if (!busy && $('#loOverall') && lastVersion!==version()) render(true)
  }
  return {mount,sync}
}
