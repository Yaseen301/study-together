import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { stripVTControlCharacters } from 'node:util'

// Accept just the temporary origin printed in cloudflared's startup banner.
const origin = /(?:^|[\s|"])(https:\/\/[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.trycloudflare\.com)(?=\/?(?:[\s|"]|$))/i
const unavailable = 'Could not connect to Cloudflare. Check your internet connection and try again.'
const missing = 'The sharing tool is missing. Open Study Together from the full extracted folder and try again.'

export function createTunnel({ binary, port, onChange = () => {} }, launch = spawn) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new RangeError('Invalid gateway port')
  let current = Object.freeze({ state: 'idle' })
  let active

  function publish(next) {
    current = Object.freeze(next)
    onChange(current)
    return current
  }

  function dispose(kill = true) {
    const run = active
    active = undefined
    clearTimeout(run.deadline)
    process.off('exit', run.kill)
    if (kill) run.kill()
  }

  function stop() {
    if (active) dispose()
    return current.state === 'idle' ? current : publish({ state: 'idle' })
  }

  function start() {
    if (active) return current
    // Ignore user tunnel configs and credentials, even on a machine with other tunnels.
    const env = Object.fromEntries(Object.entries(process.env).filter(([name]) =>
      /^(PATH|SystemRoot|WINDIR|HOME|USERPROFILE|TEMP|TMP|HOMEDRIVE|HOMEPATH|HTTPS?_PROXY|NO_PROXY)$/i.test(name)))
    let child
    try {
      child = launch(binary, ['tunnel', '--config=', '--no-autoupdate', '--url', 'http://127.0.0.1:' + port],
        { env, shell: false, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
    } catch {
      return publish({ state: 'error', message: missing })
    }
    const run = { kill: () => child.kill('SIGKILL') }
    active = run
    process.once('exit', run.kill)

    function fail(message, kill = true) {
      if (active !== run) return
      dispose(kill)
      publish({ state: 'error', message })
    }

    function connecting() {
      run.deadline = setTimeout(() => fail(unavailable), 75_000)
      run.deadline.unref()
      return publish({ state: 'starting' })
    }

    let url
    let registered = false
    function readLine(raw) {
      if (active !== run) return
      const line = stripVTControlCharacters(raw)
      if (/\b(?:Retrying connection in up to|Unregistered tunnel connection)\b/i.test(line)) {
        registered = false
        if (current.state === 'online') connecting()
        return
      }
      url ??= line.match(origin)?.[1]
      if (/\bRegistered tunnel connection\b/i.test(line)) registered = true
      // The address alone is not proof that a connection was established.
      if (registered && url && current.state !== 'online') {
        clearTimeout(run.deadline)
        publish({ state: 'online', url })
      }
    }
    const exited = () => fail(url && registered
      ? 'The invitation closed. Create a fresh link and share it again.'
      : unavailable, false)
    child.once('exit', exited)
    child.once('close', exited)
    child.on('error', err => fail(err.code === 'ENOENT' ? missing : unavailable))
    for (const input of [child.stdout, child.stderr]) {
      if (!input) continue // A failed spawn may emit an error without opening pipes.
      createInterface({ input, crlfDelay: Infinity })
        .on('error', () => fail(unavailable))
        .on('line', readLine)
    }
    return connecting()
  }

  return { start, stop, status: () => current }
}
