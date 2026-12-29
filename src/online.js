// A small WebSocket adapter for the permanent room. Both builds use the
// same app events. The hosted build has no local tunnel, owner or room code.
export const sharedKey=()=>new URLSearchParams(location.hash.slice(1)).get('together')
export const sharedUrl=()=>location.origin+'/#together='+sharedKey()
const valid=key=>typeof key==='string'&&/^[A-Za-z0-9_-]{43}$/.test(key)
export function invitationScreen(reason='Open the full link your study partner shared with you.'){
  const panel=document.getElementById('loading')
  panel.hidden=false
  panel.querySelector('p').textContent=reason
  if(panel.querySelector('form'))return
  const form=document.createElement('form')
  form.style.width='min(350px,88vw)'
  form.innerHTML=`<input type="password" aria-label="Private room link" autocomplete="off" required placeholder="Paste your private link">
    <button class="btn green full">Join our room</button>`
  panel.append(form)
  form.onsubmit=e=>{
    e.preventDefault()
    const value=form.querySelector('input').value.trim()
    let next
    try{next=new URL(value)}catch{}
    if(!next||next.origin!==location.origin||!valid(new URLSearchParams(next.hash.slice(1)).get('together'))){
      panel.querySelector('p').textContent='That link looks incomplete. Copy the entire link, including the part after #.'
      return
    }
    history.replaceState({},'',location.pathname+next.hash)
    location.reload()
  }
}

export function onlineSocket(){
  let ws,connected=false,connecting=false,stopped=false,attempt=0,seq=0,heartbeat,watchdog,retry
  const listeners=new Map(),acks=new Map()
  function fire(event,value){
    for(const fn of listeners.get(event)||[])fn(value)
  }
  function transmit(event,data,callback,ms){
    if(!connected||ws.readyState!==WebSocket.OPEN){callback?.(new Error('Disconnected'));return}
    if(!callback&&event==='move'&&ws.bufferedAmount>8192)return
    const id=callback?++seq:undefined
    if(callback){
      const timeout=setTimeout(()=>{acks.delete(id);callback(new Error('Timeout'))},ms)
      acks.set(id,(e,value)=>{clearTimeout(timeout);acks.delete(id);callback(e,value)})
    }
    ws.send(JSON.stringify({event,data,id}))
  }
  function later(){
    if(stopped||connected||connecting)return
    clearTimeout(retry)
    retry=setTimeout(connect,Math.min(12000,500*2**Math.min(attempt++,5))+Math.random()*320)
  }
  function ping(){
    if(!connected||watchdog)return
    ws.send('ping')
    watchdog=setTimeout(()=>{if(ws.readyState===1)ws.close(4000,'Reconnecting')},18000)
  }
  async function connect(){
    if(stopped||connected||connecting)return
    clearTimeout(retry)
    const key=sharedKey()
    if(!valid(key)){invitationScreen();return}
    connecting=true
    try{
      const response=await fetch('/api/entry',{method:'POST',headers:{Authorization:'Bearer '+key},signal:AbortSignal.timeout(12500)})
      if(response.status===403){
        stopped=true
        invitationScreen('This room needs a valid private link. Ask your partner for the whole link.')
        return
      }
      if(!response.ok)throw Error('Waiting for the room')
      const base=new URL('/api/room',location.href)
      base.protocol=base.protocol==='https:'?'wss:':'ws:'
      ws=new WebSocket(base,['study-v1',key])
      ws.onopen=()=>{
        connected=true;connecting=false;attempt=0
        heartbeat=setInterval(ping,25000)
        fire('connect')
      }
      ws.onmessage=({data})=>{
        if(data==='pong'){clearTimeout(watchdog);watchdog=null;return}
        const message=JSON.parse(data)
        if(message.ack!==undefined)acks.get(message.ack)?.(null,message.result)
        else if(message.event)fire(message.event,message.data)
      }
      ws.onclose=e=>{
        const wasOpen=connected
        stopped=e.code===4001
        clearInterval(heartbeat);clearTimeout(watchdog);watchdog=null
        connecting=connected=false
        for(const done of acks.values())done(new Error('Disconnected'))
        if(wasOpen)fire('disconnect',stopped?'io server disconnect':'offline')
        else fire('connect_error',new Error('Waiting for the room'))
        later()
      }
    }catch(e){
      connecting=false;fire('connect_error',e);later()
    }
  }
  addEventListener('online',()=>connected?ping():connect())
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden)(connected?ping():connect())
  })
  addEventListener('pagehide',()=>{stopped=true;clearTimeout(retry);ws?.close(1000,'Goodbye')})
  addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
  return {
    connect,
    on(event,fn){
      if(!listeners.has(event))listeners.set(event,[])
      listeners.get(event).push(fn)
    },
    get connected(){return connected},
    get active(){return !stopped},
    get volatile(){return this},
    emit:transmit,
    timeout:ms=>({emit:(event,data,callback)=>transmit(event,data,callback,ms)})
  }
}
