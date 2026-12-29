// Each pair of volunteers shares one audio-only WebRTC connection. The smaller
// socket ID always makes the offer, even if both friends switch on at once.
export function makeVoice(socket, { change, notify }) {
  const peers = new Map()
  let players = new Map()
  let selfId, mic
  let generation = 0
  let requesting = false

  function enabled(id) {
    const player = players.get(id)
    return player?.voice && player.mode !== 'dnd' && player.zone !== 'auc2'
  }
  function allowed(id) {
    return mic && id !== selfId && enabled(selfId) && enabled(id)
  }
  function remove(id) {
    const peer = peers.get(id)
    if (!peer) return
    peers.delete(id)
    document.removeEventListener('pointerdown', peer.play)
    peer.pc.close()
    peer.audio.pause()
    peer.audio.srcObject = null
  }
  function stop() {
    // Invalidate any pending permission request, including on room switches.
    generation++
    requesting = false
    mic?.getTracks().forEach(track => track.stop())
    mic = null
    for (const id of peers.keys()) remove(id)
  }

  function connect(id) {
    const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] })
    const audio = new Audio()
    const caller = selfId < id
    const peer = { pc, audio, candidates: [] }
    peers.set(id, peer)
    const current = () => peers.get(id) === peer && allowed(id)
    const send = data => {
      if (current() && socket.connected) socket.emit('signal', { to: id, data })
    }

    // Serializing SDP and candidate operations avoids races while a description
    // is being applied. An early candidate waits for the remote description.
    let queue = Promise.resolve()
    let warned = false
    function warn() {
      if (!current() || warned) return
      warned = true
      notify('Voice could not connect to a friend. Try switching your mic off and on.')
    }
    const enqueue = task => {
      queue = queue.then(() => current() && task()).catch(warn)
    }
    async function describe(description) {
      if (!current()) return
      await pc.setLocalDescription(description)
      send({ description: pc.localDescription })
    }
    peer.receive = ({ candidate, description }) => enqueue(async () => {
      if (candidate) {
        if (pc.remoteDescription) await pc.addIceCandidate(candidate)
        else if (peer.candidates.length < 128) peer.candidates.push(candidate)
        return
      }
      if (description?.type !== (caller ? 'answer' : 'offer')) return
      await pc.setRemoteDescription(description)
      for (const ice of peer.candidates.splice(0)) await pc.addIceCandidate(ice)
      if (!caller) await describe(await pc.createAnswer())
    })
    peer.play = () => {
      audio.play().catch(error => {
        if (!current() || error.name !== 'NotAllowedError') return
        notify('Tap anywhere to hear voice chat.')
        document.addEventListener('pointerdown', peer.play, { once: true })
      })
    }
    pc.ontrack = ({ track, streams }) => {
      if (!current() || track.kind !== 'audio') return
      audio.srcObject = streams[0] || new MediaStream([track])
      peer.play()
    }
    pc.onicecandidate = ({ candidate }) => {
      if (candidate) send({ candidate })
    }
    let retried = false
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') warned = retried = false
      if (pc.connectionState !== 'failed') return
      if (!retried && caller) {
        retried = true
        enqueue(async () => describe(await pc.createOffer({ iceRestart: true })))
      } else warn()
    }
    pc.addTrack(mic.getAudioTracks()[0], mic)
    if (caller) enqueue(async () => describe(await pc.createOffer()))
    return peer
  }

  socket.on('signal', ({ from, data }) => {
    if (allowed(from) && data) (peers.get(from) || connect(from)).receive(data)
  })

  function sync(roster, id) {
    if (selfId !== id) stop()
    selfId = id
    players = new Map(roster.map(p => [p.id, p]))
    if ((players.get(selfId)?.mode === 'dnd' || players.get(selfId)?.zone === 'auc2') && (mic || requesting)) stop()
    for (const id of peers.keys()) if (!allowed(id)) remove(id)
    for (const id of players.keys()) if (allowed(id) && !peers.has(id)) connect(id)
  }

  async function toggle() {
    if (mic || requesting) {
      const wasOn = !!mic
      stop()
      if (wasOn) await change({ voice: false })
      return
    }
    if (!socket.connected || !players.has(selfId)) return notify('Join a room to use voice chat.')
    if (players.get(selfId).zone === 'auc2') return notify('Silent floor · Text chat is open. Move to another floor for voice.')
    if (players.get(selfId).mode === 'dnd') return notify('Turn off Do Not Disturb to use voice chat.')
    if (!window.isSecureContext) return notify('Voice chat needs HTTPS or localhost.')
    if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) return notify('Voice chat is unavailable in this browser.')

    const request = ++generation
    requesting = true
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: false,
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      })
      if (generation !== request) {
        stream.getTracks().forEach(track => track.stop())
        return
      }
      mic = stream
      mic.getAudioTracks()[0].onended = () => {
        if (mic !== stream) return
        stop()
        change({ voice: false })
        notify('Your microphone disconnected.')
      }
      const success = await change({ voice: true })
      if (generation === request && !success) stop()
    } catch (error) {
      if (generation !== request) return
      stop()
      if (error.name === 'NotAllowedError') notify('Allow microphone access in your browser to use voice chat.')
      else notify('Microphone unavailable. Check your input device and try again.')
    } finally {
      if (generation === request) requesting = false
    }
  }

  return { toggle, sync, stop }
}
