// One audio-only connection per pair. Both browsers must opt in. Only the
// lexicographically smaller socket ID offers, including during recovery.
const stun = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }]
const stopTracks = stream => stream?.getTracks().forEach(track => track.stop())
const field = id => document.getElementById(id)

// Accept the short-lived browser credentials a TURN provider returns. Never
// read a provider API key, persist a password or relay it via the room socket.
export function parseRelay(text) {
  const input = JSON.parse(text)
  if (!input || input.secret || input.apiKey || input.token) throw Error('Unexpected credential type')
  const servers = [input.iceServers ?? input].flat().map(({ urls, username, credential }) => ({
    urls: [urls].flat().filter(url => typeof url === 'string' && /^turns?:/i.test(url)),
    username, credential,
  })).filter(entry => entry.urls.length)
  const filled = value => typeof value === 'string' && value.trim().length > 0
  if (!servers.length || servers.some(s => !filled(s.username) || !filled(s.credential)
    || s.urls.some(url => /[@\s]/.test(url)))) throw Error('Missing TURN URL or credentials')
  return servers
}

function micError(error) {
  switch (error.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Microphone blocked. Allow it in the site permissions by the address bar and in your device privacy settings, then try again.'
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'Input not found. Plug in a microphone or choose another input.'
    case 'NotReadableError':
    case 'AbortError':
      return 'Couldn’t start this input. Check your device settings and close any apps using the mic exclusively.'
    default: return 'Microphone unavailable. Try another input or browser.'
  }
}

export function makeVoice(socket, { change, notify, show }) {
  const peers = new Map()
  let players = new Map()
  let room, resume, selfId, mic, meter, permission
  let requesting = false, muted = false, generation = 0
  let selected = '', error = '', relay = []
  const track = () => mic?.getAudioTracks()[0]
  const self = () => players.get(selfId)
  const enabled = p => p?.voice && p.mode !== 'dnd' && p.zone !== 'auc2'
  const allowed = id => !!mic && socket.connected && id !== selfId && enabled(self()) && enabled(players.get(id))
  const secure = () => window.isSecureContext && navigator.mediaDevices?.getUserMedia && window.RTCPeerConnection
  function restriction() {
    if (!socket.connected || !self()) return 'Join a room to use voice chat.'
    if (self().zone === 'auc2') return 'Silent floor · Text chat is open. Move to another floor for voice.'
    if (self().mode === 'dnd') return 'Turn off Do Not Disturb to use voice chat.'
    if (!window.isSecureContext) return 'Voice needs HTTPS or localhost. A plain HTTP Wi-Fi address won’t work. Open the full HTTPS invite in your browser.'
    if (!secure()) return 'Open this link in an updated browser with microphone and WebRTC support.'
    return ''
  }

  function remove(id) {
    const peer = peers.get(id)
    if (!peer) return
    peers.delete(id)
    clearTimeout(peer.timer)
    document.removeEventListener('pointerdown', peer.play)
    peer.pc?.close()
    peer.audio.pause()
    peer.audio.srcObject = null
    peer.audio.remove()
  }
  function stop() {
    generation++
    requesting = muted = false
    resume = null
    stopTracks(mic)
    mic = null
    endMeter()
    for (const id of peers.keys()) remove(id)
    render()
  }
  function leave() {
    const active = !!mic
    stop()
    if (socket.connected && active) change({ voice: false })
  }

  // Release hardware immediately. Preserve the user's opt-in only through
  // a short transport loss, never across page loads, room switches or kicks.
  function disconnect(reason) {
    const previous = mic && enabled(self()) ? { room, muted, until: Date.now() + 45000 } : resume
    stop()
    if (reason !== 'io server disconnect') resume = previous
  }
  function enter(code) {
    const previous = resume
    stop()
    if (room !== code) relay = []
    room = code
    selfId = undefined
    if (previous?.room === room && previous?.until > Date.now()) resume = previous
  }

  function send(id, data) {
    if (allowed(id)) socket.emit('signal', { to: id, data })
  }

  // Fresh peers discard stale SDP and ICE credentials after a network change.
  // Tag every message with its offer ID so delayed packets cannot poison a retry.
  function connect(id, attempt = 0, offerId = null) {
    remove(id)
    if (!allowed(id)) return
    const caller = selfId < id
    const call = caller ? crypto.getRandomValues(new Uint32Array(2)).join('-') : offerId
    const audio = new Audio()
    const peer = { call, audio, attempt, state: attempt ? 'Reconnecting…' : 'Connecting…' }
    peers.set(id, peer)
    const current = () => peers.get(id) === peer && allowed(id)
    const status = state => { peer.state = state; render() }
    const retry = () => {
      if (!current()) return
      clearTimeout(peer.timer)
      if (peer.attempt >= 2) {
        status(relay.length ? 'Connection failed. Check the TURN credentials.' : 'No audio route. A TURN relay may be needed.')
        notify('Voice couldn’t connect. Open the mic for help.')
        return
      }
      if (!caller) send(id, { retry: true, call })
      connect(id, peer.attempt + 1)
    }
    const schedule = delay => {
      clearTimeout(peer.timer)
      peer.timer = setTimeout(retry, delay)
    }
    schedule(15000)
    // An answering browser can be waiting for the first offer or a retry.
    // It always receives the offer before trickled candidates on this socket.
    if (!call) return render()

    let pc
    try {
      pc = peer.pc = new RTCPeerConnection({ iceServers: [...stun, ...relay] })
      peer.sender = pc.addTrack(track(), mic)
    } catch {
      clearTimeout(peer.timer)
      status('Couldn’t start WebRTC. Check the browser and TURN settings.')
      return
    }
    let queue = Promise.resolve(), described = false
    const local = [], remote = []
    const enqueue = task => {
      queue = queue.then(() => current() && task()).catch(() => {
        if (!current()) return
        status('Signaling interrupted · retrying…')
        schedule(1200)
      })
    }
    async function describe(description) {
      if (!current()) return
      await pc.setLocalDescription(description)
      if (!current()) return
      send(id, { call, description: pc.localDescription.toJSON() })
      described = true
      for (const candidate of local.splice(0)) send(id, { call, candidate })
    }
    peer.receive = ({ candidate, description }) => enqueue(async () => {
      if (candidate) {
        if (pc.remoteDescription) await pc.addIceCandidate(candidate)
        else if (remote.length < 128) remote.push(candidate)
        return
      }
      if (description?.type !== (caller ? 'answer' : 'offer')) return
      await pc.setRemoteDescription(description)
      for (const ice of remote.splice(0)) await pc.addIceCandidate(ice)
      if (!caller) await describe(await pc.createAnswer())
    })
    peer.play = () => {
      if (!current() || !audio.srcObject) return
      audio.play().then(() => {
        if (current()) { peer.blocked = false; render() }
      }).catch(() => {
        if (!current()) return
        peer.blocked = true
        render()
        notify('Tap to hear voice chat.')
        document.addEventListener('pointerdown', peer.play, { once: true })
      })
    }
    pc.ontrack = ({ track: incoming, streams }) => {
      if (!current() || incoming.kind !== 'audio') return
      audio.hidden = true
      document.body.append(audio)
      audio.srcObject = streams[0] || new MediaStream([incoming])
      incoming.onended = () => { if (current()) schedule(1000) }
      peer.play()
    }
    pc.onicecandidate = ({ candidate }) => {
      if (!current() || !candidate) return
      if (described) send(id, { call, candidate: candidate.toJSON() })
      else local.push(candidate.toJSON())
    }
    pc.onconnectionstatechange = async () => {
      if (!current()) return
      if (pc.connectionState === 'connected') {
        clearTimeout(peer.timer)
        peer.attempt = 0
        status('Connected')
        try {
          const reports = await pc.getStats()
          const transport = [...reports.values()].find(r => r.selectedCandidatePairId)
          const pair = reports.get(transport?.selectedCandidatePairId)
          if (current() && pair && pc.connectionState === 'connected') {
            const relayed = [pair.localCandidateId, pair.remoteCandidateId].some(k => reports.get(k)?.candidateType === 'relay')
            status(relayed ? 'Connected · TURN' : 'Connected · direct')
          }
        } catch { /* Route details are optional. */ }
      } else if (['disconnected','failed'].includes(pc.connectionState)) {
        status('Connection lost · retrying…')
        schedule(pc.connectionState === 'failed' ? 1000 : 4500)
      }
    }
    if (caller) enqueue(async () => describe(await pc.createOffer()))
    render()
  }

  socket.on('signal', ({ from, data }) => {
    if (!allowed(from) || !data) return
    let peer = peers.get(from)
    if (data.retry && selfId < from && (!data.call || peer?.call === data.call)) {
      return connect(from, Math.min(2, (peer?.attempt ?? 0) + 1))
    }
    if (!data.call || typeof data.call !== 'string') return
    if (selfId > from && data.description?.type === 'offer' && peer?.call !== data.call) {
      connect(from, peer?.attempt, data.call)
      peer = peers.get(from)
    }
    if (peer?.call === data.call) peer.receive?.(data)
  })

  function sync(roster, id) {
    if (selfId && selfId !== id) stop()
    selfId = id
    players = new Map(roster.map(p => [p.id, p]))
    if (!self() || self().mode === 'dnd' || self().zone === 'auc2') return stop()
    if (resume) {
      muted = resume.muted
      resume = null
      join()
    }
    for (const id of peers.keys()) if (!allowed(id)) remove(id)
    for (const id of players.keys()) if (allowed(id) && !peers.has(id)) connect(id)
    render()
  }

  async function join(device = selected) {
    if (requesting) return
    const blocked = restriction()
    if (blocked) return notify(blocked)
    const request = ++generation
    requesting = true
    error = ''
    render()
    let stream
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: false,
        audio: {
          echoCancellation: true, noiseSuppression: true, autoGainControl: true,
          ...(device && { deviceId: { exact: device } }),
        },
      })
      if (generation !== request) return stopTracks(stream)
      const input = stream.getAudioTracks()[0]
      if (!input || input.readyState !== 'live') throw new DOMException('Input missing', 'NotFoundError')
      input.enabled = !muted
      const old = mic
      mic = stream
      selected = device
      input.onended = () => {
        if (mic !== stream) return
        error = 'Your microphone disconnected. Choose an available input and join again.'
        leave()
        listInputs()
        notify(error)
      }
      input.onmute = input.onunmute = render
      if (old) {
        // Keep every existing connection and the previous mute state.
        await Promise.all([...peers].map(async ([id, peer]) => {
          try { await peer.sender?.replaceTrack(input) }
          catch { if (peers.get(id) === peer) retryPeer(id) }
        }))
        stopTracks(old)
      } else if (!await change({ voice: true, muted }) && generation === request) {
        error = 'Couldn’t join voice. Check the room connection and try again.'
        leave()
      }
    } catch (reason) {
      stopTracks(stream)
      if (generation !== request) return
      if (mic === stream) stop()
      error = micError(reason) + (mic ? ' Your previous input is still selected.' : '')
      notify(error)
    } finally {
      if (generation === request) requesting = false
      listInputs()
      render()
      startMeter()
    }
  }
  function retryPeer(id) {
    if (selfId > id) send(id, { retry: true, call: peers.get(id)?.call })
    connect(id)
  }
  function retryAll() {
    for (const id of [...peers.keys()]) retryPeer(id)
  }
  function mute() {
    if (!mic) return
    muted = !muted
    track().enabled = !muted
    change({ muted })
    render()
  }

  // Reading status must never start capture or prompt. Some browsers expose
  // device capture but do not implement the microphone permissions query.
  async function readPermission() {
    if (permission || !secure() || !navigator.permissions?.query) return
    try {
      permission = await navigator.permissions.query({ name: 'microphone' })
      permission.onchange = render
      render()
    } catch { /* getUserMedia reports the reason on explicit opt-in. */ }
  }
  async function listInputs() {
    const select = field('voiceInput')
    if (!select || !navigator.mediaDevices?.enumerateDevices) return
    try {
      const devices = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput' && d.deviceId)
      if (select !== field('voiceInput')) return
      select.replaceChildren(new Option('System default', ''))
      for (const device of devices) select.add(new Option(device.label || 'Input ' + select.length, device.deviceId))
      select.value = selected
      if (select.selectedIndex < 0) {
        selected = ''
        select.value = ''
      }
    } catch { /* Device names are optional until permission is granted. */ }
  }
  navigator.mediaDevices?.addEventListener?.('devicechange', listInputs)
  addEventListener('pagehide', stop)
  addEventListener('online', () => {
    for (const [id, peer] of [...peers]) if (peer.pc?.connectionState !== 'connected') retryPeer(id)
  })

  function endMeter() {
    if (!meter) return
    clearInterval(meter.tick)
    meter.context.close().catch(() => {})
    meter = null
  }
  function startMeter() {
    endMeter()
    const el = field('voiceMeter')
    if (!mic || !el) return
    try {
      const context = new AudioContext()
      meter = { context }
      const analyser = context.createAnalyser()
      analyser.fftSize = 1024
      context.createMediaStreamSource(mic).connect(analyser)
      const samples = new Float32Array(analyser.fftSize)
      const resumeAudio = () => context.resume().catch(() => {})
      resumeAudio()
      field('voiceResumeMeter').onclick = resumeAudio
      meter.tick = setInterval(() => {
        if (!el.isConnected) return endMeter()
        analyser.getFloatTimeDomainData(samples)
        let sum = 0
        for (const sample of samples) sum += sample * sample
        el.value = muted || track()?.muted ? 0 : Math.min(1, Math.sqrt(sum / samples.length) * 6)
        field('voiceResumeMeter').hidden = context.state === 'running'
        field('voiceLevel').textContent = context.state !== 'running' ? 'Paused' : Math.round(el.value * 100) + '%'
      }, 80)
    } catch {
      endMeter()
      field('voiceLevel').textContent = 'Meter unavailable'
    }
  }

  function render() {
    const status = field('voiceStatus')
    if (!status) return
    const reason = restriction()
    field('voicePermission').textContent = ({
      granted: 'Access allowed', denied: 'Access blocked', prompt: 'Permission needed',
    })[permission?.state] || ''
    status.textContent = reason || (requesting ? 'Waiting for microphone access…' :
      !mic ? 'Voice is off' : muted ? 'Muted · listening only' :
      track()?.muted ? 'Input paused by your device. Check the hardware mute switch.' :
      !peers.size ? 'Mic on · waiting for someone to join voice' : 'Mic on · ' + track().label)
    field('voiceError').textContent = error
    field('voiceInput').disabled = requesting || !!reason
    field('voiceJoin').hidden = !!mic || requesting || !!reason
    field('voiceLeave').hidden = !mic && !requesting
    field('voiceLeave').textContent = requesting && !mic ? 'Cancel' : 'Leave voice'
    field('voiceMute').hidden = !mic
    field('voiceMute').textContent = muted ? 'Unmute' : 'Mute'
    field('voiceMute').disabled = requesting
    field('voiceRetry').hidden = !peers.size
    field('voiceHear').hidden = ![...peers.values()].some(p => p.blocked)
    field('voiceRoute').textContent = relay.length ? 'TURN configured · this tab only' : 'Optional TURN relay'
    field('voiceClear').hidden = !relay.length
    if (!mic) {
      field('voiceMeter').value = 0
      field('voiceLevel').textContent = 'Off'
      field('voiceResumeMeter').hidden = true
    }
    const list = field('voicePeers')
    list.replaceChildren()
    for (const [id, player] of players) {
      if (id === selfId) continue
      const peer = peers.get(id)
      const row = document.createElement('li')
      const name = document.createElement('b')
      name.textContent = player.name
      const info = document.createElement('small')
      info.textContent = enabled(player) ? [player.muted ? 'Muted' : '', peer?.blocked ? 'Tap to hear' : peer?.state || 'In voice'].filter(Boolean).join(' · ')
        : player.mode === 'dnd' ? 'Do Not Disturb' : player.zone === 'auc2' ? 'Silent floor' : 'Voice off'
      row.append(name, info)
      list.append(row)
    }
  }

  function open() {
    if (!self() || self().mode === 'dnd' || self().zone === 'auc2') return notify(restriction())
    show('voice', 'Voice chat', `
      <section class="micPanel">
        <div class="micReadout">
          <strong id="voiceStatus" role="status"></strong>
          <label for="voiceMeter">Input level <small id="voiceLevel"></small></label>
          <meter id="voiceMeter" min="0" max="1" value="0"></meter>
          <button class="btn full" id="voiceResumeMeter" hidden>Enable input meter</button>
        </div>
        <p id="voiceError" role="alert"></p>
        <label for="voiceInput">Microphone <small id="voicePermission"></small></label>
        <select id="voiceInput" aria-describedby="voiceHelp"><option value="">System default</option></select>
        <p id="voiceHelp">Both of you need to join voice. Allow microphone access to see all inputs. Closing this panel keeps the call going.</p>
        <div class="row">
          <button class="btn green" id="voiceJoin">Join voice</button>
          <button class="btn yellow" id="voiceMute">Mute</button>
          <button class="btn" id="voiceLeave">Leave voice</button>
        </div>
        <ul id="voicePeers" aria-label="Room voices"></ul>
        <button class="btn green full" id="voiceHear">Tap to hear</button>
        <button class="btn full" id="voiceRetry">Reconnect audio</button>
        <details>
          <summary id="voiceRoute"></summary>
          <p>If a network blocks direct audio, paste short-lived TURN credentials from your provider. Never paste an API key. Credentials last only in memory in this tab.</p>
          <label for="voiceRelay">TURN JSON</label>
          <input id="voiceRelay" type="password" autocomplete="off" maxlength="8192" spellcheck="false">
          <div class="row">
            <button class="btn green" id="voiceApply">Use relay</button>
            <button class="btn" id="voiceClear">Remove relay</button>
          </div>
          <p role="alert" id="voiceRelayError"></p>
        </details>
      </section>`)
    field('voiceJoin').onclick = () => join()
    field('voiceInput').onchange = event => {
      if (mic) join(event.target.value)
      else selected = event.target.value
    }
    field('voiceMute').onclick = mute
    field('voiceLeave').onclick = leave
    field('voiceRetry').onclick = retryAll
    field('voiceHear').onclick = () => { for (const peer of peers.values()) if (peer.blocked) peer.play() }
    function configure(next) {
      relay = next
      field('voiceRelay').value = ''
      field('voiceRelayError').textContent = ''
      render()
      retryAll()
    }
    field('voiceApply').onclick = () => {
      try {
        const next = parseRelay(field('voiceRelay').value)
        new RTCPeerConnection({ iceServers: next }).close()
        configure(next)
      } catch {
        field('voiceRelayError').textContent = 'Check your JSON. Include a turn: or turns: URL, username and credential.'
      }
    }
    field('voiceClear').onclick = () => configure([])
    readPermission()
    listInputs()
    render()
    startMeter()
  }

  return { open, sync, stop, disconnect, enter }
}
