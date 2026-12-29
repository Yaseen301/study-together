import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'
import { createTunnel } from '../tunnel.mjs'

const link = 'https://cozy-little-study-bear.trycloudflare.com'
const registration = '2026-01-02 INF Registered tunnel connection connIndex=0 protocol=http2\r\n'

function fixture(t) {
  const children = []
  const changes = []
  const initial = process.listenerCount('exit')
  const tunnel = createTunnel({
    binary: 'C:\\Study Together\\cloudflared.exe', port: 49222, onChange: status => changes.push(status)
  }, (binary, args, opts) => {
    const child = Object.assign(new EventEmitter(), {
      binary, args, opts, stdout: new PassThrough(), stderr: new PassThrough(),
      kills: 0, kill() { this.kills++ }
    })
    children.push(child)
    return child
  })
  t.after(() => {
    tunnel.stop()
    assert.equal(process.listenerCount('exit'), initial)
  })
  return { tunnel, children, changes }
}

test('starts one hidden process for the loopback gateway and waits for registration', t => {
  const { tunnel, children, changes } = fixture(t)
  assert.deepEqual(tunnel.status(), { state: 'idle' })
  assert.deepEqual(tunnel.start(), { state: 'starting' })
  tunnel.start()
  assert.equal(children.length, 1)
  const [child] = children
  assert.equal(child.binary, 'C:\\Study Together\\cloudflared.exe')
  assert.deepEqual(child.args, ['tunnel', '--config=', '--no-autoupdate', '--url', 'http://127.0.0.1:49222'])
  assert.equal(child.opts.shell, false)
  assert.equal(child.opts.windowsHide, true)
  assert.equal(child.opts.env.TUNNEL_TOKEN, undefined)
  child.stderr.write('INF |   \x1b[32m' + link.slice(0, 16))
  child.stderr.write(link.slice(16) + '\x1b[0m   |\r\n')
  assert.equal(tunnel.status().state, 'starting')
  child.stdout.write(registration + registration)
  assert.deepEqual(tunnel.status(), { state: 'online', url: link })
  assert.deepEqual(tunnel.stop(), { state: 'idle' })
  tunnel.stop()
  assert.equal(child.kills, 1)
  assert.deepEqual(changes.map(c => c.state), ['starting', 'online', 'idle'])
})

test('rejects unsafe origins and accepts registration before the URL', t => {
  const { tunnel, children } = fixture(t)
  tunnel.start()
  const [child] = children
  child.stderr.write(registration)
  for (const fake of [link + '.evil.net', link + '/abc', link + ':1234', link + '@evil.net',
    'http://abc.trycloudflare.com', 'https://-test.trycloudflare.com', 'https://abc.zz.trycloudflare.com']) {
    child.stdout.write('INF | ' + fake + ' |\n')
    assert.deepEqual(tunnel.status(), { state: 'starting' })
  }
  child.stdout.write(link + '\n')
  assert.deepEqual(tunnel.status(), { state: 'online', url: link })
})

test('stale events after stopping cannot affect a new process', t => {
  const { tunnel, children } = fixture(t)
  tunnel.start()
  tunnel.stop()
  tunnel.start()
  const [old, next] = children
  old.stdout.write(link + '\n' + registration)
  old.emit('error', Error('late failure'))
  old.emit('exit', 1)
  assert.equal(tunnel.status().state, 'starting')
  next.stderr.write(link + '\n' + registration)
  next.emit('exit', 1)
  next.emit('close', 1)
  assert.equal(tunnel.status().state, 'error')
  assert.equal(tunnel.status().url, undefined)
  assert.equal(next.kills, 0)
})

test('retries do not extend the timeout and a recovered tunnel keeps its link', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { tunnel, children } = fixture(t)
  tunnel.start()
  const [child] = children
  child.stderr.write(link + '\n' + registration)
  t.mock.timers.tick(100_000)
  assert.equal(tunnel.status().state, 'online')
  child.stderr.write('INF Unregistered tunnel connection\n')
  assert.deepEqual(tunnel.status(), { state: 'starting' })
  child.stderr.write(registration)
  assert.deepEqual(tunnel.status(), { state: 'online', url: link })
  child.stderr.write('INF Retrying connection in up to 1s\n')
  t.mock.timers.tick(60_000)
  child.stderr.write('INF Retrying connection in up to 2s\n')
  t.mock.timers.tick(20_000)
  assert.equal(tunnel.status().state, 'error')
  assert.equal(child.kills, 1)
})

test('missing binary and invalid gateway fail without leaking internal details', t => {
  const { tunnel, children } = fixture(t)
  tunnel.start()
  children[0].emit('error', Object.assign(Error('secret-path'), { code: 'ENOENT' }))
  assert.equal(tunnel.status().state, 'error')
  assert.doesNotMatch(tunnel.status().message, /secret-path/)
  assert.throws(() => createTunnel({ port: '1234/path' }), RangeError)
})

test('times out when the banner is printed but registration never arrives', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { tunnel, children } = fixture(t)
  tunnel.start()
  children[0].stderr.write(link + '\n')
  t.mock.timers.tick(75_000)
  assert.equal(tunnel.status().state, 'error')
  assert.equal(tunnel.status().url, undefined)
  assert.equal(children[0].kills, 1)
  children[0].stderr.write(registration)
  assert.equal(tunnel.status().state, 'error')
})

test('a failed launch is recoverable even if no streams are opened', t => {
  const child = Object.assign(new EventEmitter(), { kill() {} })
  let attempt = 0
  const tunnel = createTunnel({ port: 4000 }, () => {
    if (!attempt++) throw Error('internal details')
    return child
  })
  t.after(tunnel.stop)
  assert.equal(tunnel.start().state, 'error')
  assert.doesNotMatch(tunnel.status().message, /internal details/)
  assert.equal(tunnel.start().state, 'starting')
  child.emit('error', Error('no streams'))
  assert.equal(tunnel.status().state, 'error')
})
