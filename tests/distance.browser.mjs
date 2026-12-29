import assert from 'node:assert/strict'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { chromium } from '@playwright/test'
import { createStudyServer } from '../server.mjs'

test('one private link brings a phone to the host, including on a later study date', {timeout: 160_000}, async t => {
  const dataDir = await mkdtemp(join(tmpdir(), 'study-phone-'))
  const server = createStudyServer({
    dataDir,
    tunnelFactory: ({ port, onChange }) => ({
      start: () => onChange({ state: 'online', url: 'http://127.0.0.1:' + port }),
      stop: () => {},
    }),
  })
  let browser
  t.after(async () => {
    await browser?.close()
    await server.close()
    await rm(dataDir, { recursive: true, force: true })
  })
  server.http.listen(0, '127.0.0.1')
  await once(server.http, 'listening')
  const url = 'http://localhost:' + server.http.address().port
  browser = await chromium.launch({
    channel: process.platform === 'win32' && !existsSync(chromium.executablePath()) ? 'msedge' : undefined,
    args: ['--enable-unsafe-swiftshader', '--mute-audio'],
  })
  const errors = []
  const open = async (address, phone = false) => {
    const page = await browser.newPage(phone
      ? { viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true }
      : { viewport: { width: 864, height: 540 }, permissions: ['clipboard-read', 'clipboard-write'] })
    page.on('pageerror', error => errors.push(error.message))
    // Leave capacity for both WebGL contexts when testing on software graphics.
    await page.addInitScript(() => {
      const request = window.requestAnimationFrame.bind(window)
      window.requestAnimationFrame = callback => setTimeout(() => request(callback), 350)
    })
    await page.goto(address)
    try {
      await page.locator('#loading[hidden]').waitFor({state:'attached'})
    } catch (error) {
      t.diagnostic(await page.locator('#loading').innerText())
      t.diagnostic(errors.join(', '))
      throw error
    }
    return page
  }
  const tap = (p, selector) => p.locator(selector).evaluate(el => el.click())
  const host = await open(url)
  const link = async () => {
    await tap(host,'#makeLink')
    await host.bringToFront()
    await tap(host,'#copyCity0')
    await host.locator('#toast').filter({hasText:'Copied'}).waitFor()
    const text = await host.evaluate(() => navigator.clipboard.readText())
    assert.match(text, /[?]room=[A-Z2-9]{6}#invite=[\w-]+$/)
    return text
  }
  await tap(host,'#map')
  await tap(host,'[data-place=garden]')
  await host.locator('#zone').filter({hasText:'Bloom Garden'}).waitFor()
  await tap(host,'#invite')
  const initial = await link()
  const phone = await open(initial,true)
  await phone.locator('#zone').filter({hasText:'Bloom Garden'}).waitFor()
  await host.locator('#count').filter({hasText:'2 here'}).waitFor()
  assert.equal(await phone.locator('#name').innerText(), 'Coco')
  await tap(phone, '#wardrobe')
  await phone.fill('#nickname', 'Hazel')
  await tap(phone, '#saveLook')
  await host.locator('.ticket').filter({hasText:'Hazel is here'}).waitFor()
  await tap(host, '#stopLink')
  await phone.locator('#loading').filter({hasText:'ended sharing'}).waitFor()
  await phone.close()
  await host.locator('#partner').filter({hasText:'Hazel'}).waitFor()
  const second = await link()
  assert.notEqual(second, initial)
  const otherPhone = await open(second, true)
  await otherPhone.locator('#name').filter({hasText:'Hazel'}).waitFor()
  await otherPhone.locator('#count').filter({hasText:'2 here'}).waitFor()
  assert.deepEqual(errors, [])
})

