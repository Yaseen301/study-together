import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createStudyServer } from './server.mjs'

function openBrowser(url) {
  const browser = spawn(join(process.env.SystemRoot, 'explorer.exe'), [url], {
    windowsHide: true, stdio: 'ignore',
  })
  browser.on('error', () => console.log('Open this address in your browser: ' + url))
  browser.unref()
}

async function alreadyRunning(port) {
  try {
    const response = await fetch('http://127.0.0.1:' + port + '/', {
      method: 'HEAD', redirect: 'error', signal: AbortSignal.timeout(1500),
    })
    return response.ok && response.headers.get('X-Study-Together') === 'launcher'
  } catch {
    return false
  }
}

export async function launch({ port = 3001, open = openBrowser, library = false } = {}) {
  const dest = library ? '/?place=auc' : ''
  const url = 'http://localhost:' + port + dest
  if (port && await alreadyRunning(port)) return open(url)
  if (!existsSync(new URL('./dist/index.html', import.meta.url))) {
    throw new Error('Some files are missing. Extract the whole ZIP first, then try again.')
  }
  const local = process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local')
  const app = createStudyServer({ dataDir: join(local, 'Study Together') })
  app.http.prependListener('request', (req, res) => {
    if (req.method === 'HEAD' && req.url === '/') res.setHeader('X-Study-Together', 'launcher')
  })
  try {
    app.http.listen(port, '127.0.0.1')
    await once(app.http, 'listening')
  } catch (error) {
    await app.close()
    if (error.code !== 'EADDRINUSE') throw error
    // Another double-click may have won the race to start the app.
    if (await alreadyRunning(port)) return open(url)
    throw new Error('Another program is using port ' + port + '. Close it and try again.')
  }
  const address = 'http://localhost:' + app.http.address().port + dest
  console.log('\n  Study Together is ready at ' + address)
  console.log('  Keep this window open while you study. Close it when you finish.\n')
  open(address)
  return app
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const app = await launch({library: process.env.STUDY_LANDING === 'auc'})
    if (app) {
      let closing = false
      for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) {
        process.once(signal, () => {
          if (!closing) app.close()
          closing = true
        })
      }
    }
  } catch (error) {
    console.error('Study Together could not start. ' + error.message)
    process.exitCode = 1
  }
}
