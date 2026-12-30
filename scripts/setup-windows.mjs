// Source checkout / release preparation only. The portable app needs no installer.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const offline = process.argv.includes('--offline')
const nodeVersion = 'v26.15.1'
const cloudflared = '2026.12.2'
const sha256 = data => createHash('sha256').update(data).digest('hex')

async function ensure(name, url, digest) {
  const file = '.runtime/' + name
  if (existsSync(file)) {
    if (sha256(readFileSync(file)) !== digest) {
      throw new Error(file + ' did not match the expected release. Check the file before trying again.')
    }
    return
  }
  if (offline) throw new Error('Missing ' + file + ' in offline mode.')
  console.log('Downloading ' + name + '...')
  const response = await fetch(url, { signal: AbortSignal.timeout(180_000) })
  if (!response.ok) throw new Error('Could not download ' + name + ' (HTTP ' + response.status + ').')
  const data = Buffer.from(await response.arrayBuffer())
  if (sha256(data) !== digest) throw new Error('Download verification failed for ' + name + '.')
  writeFileSync(file, data, { flag: 'wx' })
}

function prepareSource() {
  const updated = path => existsSync(path) ? statSync(path).mtimeMs : 0
  const inputs = ['index.html', 'vite.config.js', 'package.json', 'package-lock.json', 'library.js', 'harvest.js','learning.js', 'src', 'public']
  const installed = updated('node_modules/.package-lock.json')
  const install = !existsSync('node_modules/.bin/vite.cmd') || !existsSync('node_modules/socket.io/package.json')
    || updated('package-lock.json') > installed || updated('package.json') > installed
  const run = command => execFileSync(process.env.ComSpec, ['/d', '/c', command], { stdio: 'inherit' })
  if (install) run('npm.cmd ci --no-audit --no-fund')
  const built = updated('dist/index.html')
  const changed = path => updated(path) > built || (statSync(path).isDirectory()
    && readdirSync(path).some(name => changed(path + '/' + name)))
  if (install || !built || inputs.some(changed)) run('npm.cmd run build')
}

try {
  mkdirSync('.runtime', { recursive: true })
  await ensure('cloudflared-license.txt',
    'https://raw.githubusercontent.com/cloudflare/cloudflared/' + cloudflared + '/LICENSE',
    '58d1e17ffe5109a7ae296caafcadfdbe6a7d176f0bc4ab01e12a689b0499d8bd')
  await ensure('cloudflared.exe',
    'https://github.com/cloudflare/cloudflared/releases/download/' + cloudflared + '/cloudflared-windows-amd64.exe',
    '6957105acaf646bd45a85f651057bde93738a7124dc41d6324f8abfe530a7264')
  if (process.argv.includes('--package')) {
    if (process.version !== nodeVersion || process.arch !== 'x64' || process.platform !== 'win32') {
      throw new Error('Packaging requires Node.js ' + nodeVersion + ' for Windows x64.')
    }
    await ensure('node-license.txt',
      'https://raw.githubusercontent.com/nodejs/node/' + nodeVersion + '/LICENSE',
      '1566d3e45ef9276ddbf693d9eb7e4fa60d25261c13f9feebb800158294d88cc8')
  } else {
    prepareSource()
  }
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
