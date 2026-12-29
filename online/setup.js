const $=s=>document.querySelector(s)
const nonce=location.hash.slice(1)
let current,requesting=false
const steps={
  start:['On this PC','One link for two.',
    'Meet at the AUC Library from different cities. Your room will work even when one of you has turned off your computer.',
    'Only one of you needs a Cloudflare account. Sign in or create a free account, allow access, then come back here. You’ll choose when to publish.',
    'Use Workers Free. There are daily limits. This setup never asks for a card or changes your plan.'],
  login:['Step 1 of 2','Finish signing in.',
    'Use the Cloudflare tab to sign in and allow access. You can leave this window open.',
    'Once the sign-in is complete, come back here to review your room.','Nothing is published during sign-in.'],
  ready:['Step 2 of 2','Ready to publish?',
    'The website will be public. Only people with the full private link can enter your room. Keep the link between you.',
    'Cloudflare will store new passports and study sessions. Your local study history, photos and library tour stay on this computer.',
    'Choose a Workers Free account. If Cloudflare asks you to pay, stop and check your plan.'],
  publishing:['Publishing','Making your room…',
    'Cloudflare is setting up the site and the shared room. Keep this window open.','We’ll check your link as soon as the site is ready.',''],
  checking:['Checking','Testing your link…','New sites can take a few minutes to become available.','',''],
  pending:['Waiting','Let’s check again.',
    'Cloudflare returned an address. We couldn’t verify it yet. Give it a few minutes and check again.',
    'Your link is saved on this PC. You can reopen setup later.',''],
  done:['Room ready','Your link is ready.',
    'Copy it once and send it to your partner in a private message. Both of you can open the same link, bookmark it and come back anytime.',
    'You can now close setup and turn off this computer.',
    'Anyone with the full link can join. Each person should use the same browser on each visit to keep their own passport.'],
  closed:['Closed','Setup closed.','You can close this tab. Double-click the setup file whenever you need it.','',''],
  disconnected:['Unavailable','Reopen setup.',
    'Double-click Set up our link again. Closing the setup window won’t delete a published room.','',''],
}
async function call(path,account){
  const res=await fetch('/'+path,{method:'POST',headers:{'X-Setup-Key':nonce,'X-Account':account||''}})
  if(!res.ok)throw Error('Setup closed')
  if(path==='status')return res.json()
}
function draw(state){
  current=state
  const {stage,busy,message,onboarding,accounts=[],link}=state
  const [badge,title,first,second,foot]=steps[stage]
  $('#badge').textContent=badge
  $('#badge').className=stage==='done'?'live':busy?'busy':''
  $('#step').innerHTML=`<h1>${title}</h1><p>${first}</p>${second?'<p>'+second+'</p>':''}`
  $('#foot').textContent=foot
  $('#error').textContent=message||''
  $('#error').hidden=!message
  $('#workers').hidden=!onboarding
  if(onboarding)$('#workers').href=onboarding
  $('#options').hidden=stage!=='ready'
  $('#account').replaceChildren(...accounts.map(a=>new Option(a.name,a.id)))
  $('#login').hidden=stage!=='start'
  $('#publish').hidden=stage!=='ready'
  $('#publish').textContent=link?'Publish update with the same link':'Publish my room'
  $('#verify').hidden=stage!=='pending'
  $('#copy').hidden=$('#open').hidden=stage!=='done'
  $('#link').hidden=true
  $('#update').hidden=!['done','pending'].includes(stage)
  $('#quit').disabled=!!busy
  $('#quit').hidden=['disconnected','closed'].includes(stage)
  if(stage==='done'){
    $('#open').href=link
    $('#link').value=link
  }
}
async function refresh(){
  try{
    const next=await call('status')
    draw(next)
    if(next.busy)setTimeout(refresh,950)
    else requesting=false
  }catch{draw({stage:'disconnected'})}
}
async function act(name){
  if(requesting||current?.busy)return
  requesting=true
  try{
    await call(name,$('#account').value)
    if(name==='quit')draw({stage:'closed'})
    else refresh()
  }catch{draw({stage:'disconnected'})}
}
for(const id of ['login','publish','verify','quit'])$('#'+id).onclick=()=>act(id)
$('#update').onclick=()=>act('login')
$('#copy').onclick=async()=>{
  try{
    await navigator.clipboard.writeText(current.link)
    $('#copy').textContent='Copied! Paste it into your chat'
  }catch{
    $('#link').hidden=false;$('#link').select()
    $('#copy').textContent='Select the link below and copy it'
  }
}
$('#link').onclick=e=>e.target.select()
refresh()
