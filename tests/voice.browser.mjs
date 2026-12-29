// Optional smoke test. Uses synthetic audio, two browser contexts, no STUN
// service, no physical microphone and a throwaway database.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { chromium } from '@playwright/test'
import { createStudyServer } from '../server.mjs'

test('opt-in voice carries audio both ways, closes on DND and reconnects', async t => {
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
      const socket = io()
      const change = async data => (await socket.emitWithAck('change', data)).ok
      const voice = makeVoice(socket, {change, notify: text => notifications.push(text)})
      const players = new Map()
      socket.on('player', p => {
        players.set(p.id, p)
        voice.sync([...players.values()], socket.id)
      })
      socket.on('left', p => {
        players.delete(p.id)
        voice.sync([...players.values()], socket.id)
      })
      window.enter = async code => {
        const result = await socket.emitWithAck('enter', {code, name:'Bear', token:crypto.randomUUID()})
        for(const p of result.players) players.set(p.id,p)
        voice.sync([...players.values()], socket.id)
        return result.code
      }
      window.toggle = voice.toggle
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
    page.setDefaultTimeout(12_000)
    await page.goto(url)
  }
  const [a, b] = pages
  const code = await a.evaluate(() => window.enter())
  await b.evaluate(code => window.enter(code), code)
  await a.evaluate(() => window.toggle())
  assert.equal(await a.evaluate(() => connections.length), 0)

  async function checkAudio(page) {
    await page.waitForFunction(async () => {
      const pc = connections.at(-1)
      if (pc?.connectionState !== 'connected') return false
      const reports = [...(await pc.getStats()).values()]
      return reports.some(r => r.type === 'inbound-rtp' && r.kind === 'audio' && r.bytesReceived > 0)
        && reports.some(r => r.type === 'outbound-rtp' && r.kind === 'audio' && r.bytesSent > 0)
    })
  }
  await b.evaluate(() => window.toggle())
  await Promise.all(pages.map(checkAudio))
  await b.evaluate(() => window.quiet(true))
  await Promise.all(pages.map(page => page.waitForFunction(() => connections.at(-1).connectionState === 'closed')))
  await b.evaluate(() => window.quiet(false))
  await b.evaluate(() => window.toggle())
  await Promise.all(pages.map(checkAudio))
  for (const page of pages) assert.deepEqual(await page.evaluate(() => notifications), [])
  assert.deepEqual(errors, [])
})
