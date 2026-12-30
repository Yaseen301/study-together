// Exercise real browser media tracks, local ICE and the production room server.
// Synthetic inputs keep the test independent of hardware and external services.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { chromium } from '@playwright/test'
import { createStudyServer } from '../server.mjs'
import { parseRelay } from '../src/voice.js'
import { planFor } from '../library.js'

test('TURN accepts temporary relay credentials and rejects missing or API credentials', () => {
  const urls = ['turn:example.test:3478', 'turns:example.test:443?transport=tcp']
  const turn = { urls, username: 'test', credential: 'temporary' }
  assert.deepEqual(parseRelay(JSON.stringify({ iceServers: [{ urls: 'stun:example.test' }, turn] })), [turn])
  assert.deepEqual(parseRelay(JSON.stringify({ ...turn, urls: urls[0] })), [{ ...turn, urls: urls.slice(0, 1) }])
  for (const bad of [null, { ...turn, apiKey: 'no' }, { urls }, { ...turn, urls: 'https://example.test' }])
    assert.throws(() => parseRelay(JSON.stringify(bad)))
})

test('voice carries audible media both ways, switches inputs, mutes and recovers safely', async t => {
  const base = await mkdtemp(join(tmpdir(), 'study-voice-'))
  const distDir = join(base, 'dist')
  const server = createStudyServer({ dataDir: base, distDir })
  let browser
  t.after(async () => {
    await browser?.close()
    await server.close()
    await rm(base, { recursive: true, force: true })
  })
  await mkdir(distDir)
  await copyFile(new URL('../src/voice.js', import.meta.url), join(distDir, 'voice.js'))
  await copyFile(new URL('../node_modules/socket.io-client/dist/socket.io.esm.min.js', import.meta.url), join(distDir, 'socket.js'))
  await writeFile(join(distDir, 'index.html'), `
    <button id="voice">Voice</button><div id="panel"></div>
    <script type="module">
      import { io } from './socket.js'
      import { makeVoice } from './voice.js'
      window.connections = []
      window.notifications = []
      window.RTCPeerConnection = class extends RTCPeerConnection {
        constructor() {
          super({iceServers: []})
          connections.push(this)
        }
      }
      const socket = window.socket = io()
      const change = async data => (await socket.emitWithAck('change', data)).ok
      const show = (_, title, html) => document.querySelector('#panel').innerHTML = html
      const voice = makeVoice(socket, {change, show, notify: text => notifications.push(text)})
      document.querySelector('#voice').onclick = voice.open
      const players = new Map()
      const token = crypto.randomUUID()
      let room, entering
      socket.on('player', p => {
        if (entering) return
        players.set(p.id, p)
        voice.sync([...players.values()], socket.id)
      })
      socket.on('left', p => {
        players.delete(p.id)
        voice.sync([...players.values()], socket.id)
      })
      window.enter = async code => {
        entering = true
        const result = await socket.emitWithAck('enter', {code, name:'Bear', token})
        entering = false
        voice.enter(room = result.code)
        players.clear()
        for(const p of result.players) players.set(p.id,p)
        voice.sync([...players.values()], socket.id)
        return result.code
      }
      socket.on('disconnect', voice.disconnect)
      socket.on('connect', () => { if (room) enter(room) })
      window.quiet = async active => {
        if(active) voice.stop()
        await change({ mode:active?'dnd':'open', voice:false })
      }
    </script>`)
  server.http.listen(0, '127.0.0.1')
  await once(server.http, 'listening')
  const url = 'http://127.0.0.1:' + server.http.address().port
  browser = await chromium.launch({
    channel: process.platform === 'win32' && !existsSync(chromium.executablePath()) ? 'msedge' : undefined,
    headless: true,
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--mute-audio'],
  })
  const pages = await Promise.all([browser.newPage(), browser.newPage()])
  const errors = []
  for (const page of pages) {
    page.on('pageerror', e => errors.push(e.message))
    page.setDefaultTimeout(22_000)
    await page.goto(url)
  }
  const [a, b] = pages
  const code = await a.evaluate(() => window.enter())
  await b.evaluate(code => window.enter(code), code)
  await Promise.all(pages.map(p => p.click('#voice')))
  await a.click('#voiceJoin')
  await a.waitForFunction(() => document.querySelector('#voiceMeter').value > 0)
  assert.equal(await a.evaluate(() => connections.length), 0)

  async function checkAudio(page) {
    await page.waitForFunction(() => connections.at(-1)?.connectionState === 'connected')
    const ok = await page.evaluate(async () => {
      const pc = connections.at(-1)
      for (let i = 0; i < 80; i++) {
        const reports = [...(await pc.getStats()).values()]
        if (reports.some(r => r.type === 'inbound-rtp' && r.kind === 'audio' && r.bytesReceived > 0 && r.totalAudioEnergy > 0)
          && reports.some(r => r.type === 'outbound-rtp' && r.kind === 'audio' && r.bytesSent > 0)
          && document.querySelector('audio')?.paused === false) return true
        await new Promise(resolve => setTimeout(resolve, 100))
      }
      return false
    })
    assert.ok(ok, 'Received non-silent audio and played the remote track')
  }
  await b.click('#voiceJoin')
  await Promise.all(pages.map(checkAudio))
  await a.click('#voiceMute')
  await b.waitForFunction(() => document.querySelector('#voicePeers').innerText.includes('Muted'))
  await a.evaluate(() => { window.previous = connections.at(-1).getSenders()[0].track })
  await a.selectOption('#voiceInput', { index: 1 })
  await a.waitForFunction(() => previous.readyState === 'ended' && connections.at(-1).getSenders()[0].track.enabled === false)
  await a.click('#voiceRetry')
  await Promise.all(pages.map(page => page.waitForFunction(() => connections.length > 1 && connections.at(-1).connectionState === 'connected')))
  await a.evaluate(() => { window.before = connections.length; socket.io.engine.close() })
  await a.waitForFunction(() => connections.length > before && connections.at(-1).connectionState === 'connected')
  assert.equal(await a.evaluate(() => connections.at(-1).getSenders()[0].track.enabled),false)
  await a.click('#voiceMute')
  await Promise.all(pages.map(checkAudio))
  await b.evaluate(() => window.quiet(true))
  await Promise.all(pages.map(page => page.waitForFunction(() => connections.at(-1).connectionState === 'closed')))
  await b.evaluate(() => window.quiet(false))
  await b.click('#voiceJoin')
  await Promise.all(pages.map(checkAudio))
  const { x, z, yaw } = planFor('auc2').seats[0]
  const result = await b.evaluate(data => socket.emitWithAck('place',data), {zone:'auc2',seat:'auc2-0',x,z,yaw})
  assert.equal(result.player.voice,false)
  await Promise.all(pages.map(page => page.waitForFunction(() => connections.at(-1).connectionState === 'closed')))
  await a.click('#voiceLeave')
  for (const page of pages) assert.deepEqual(await page.evaluate(() => notifications), [])
  await a.evaluate(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Denied','NotAllowedError')) })
  await a.click('#voiceJoin')
  await a.waitForFunction(() => document.querySelector('#voiceError').textContent.includes('Microphone blocked'))
  assert.equal(await a.locator('#voiceLeave').isVisible(), false)
  assert.deepEqual(errors, [])
})
