// Run after npm run build. Two isolated browsers share a real room server.
// DOM activation keeps this functional test independent of camera/layout tests.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { chromium } from '@playwright/test'
import { createStudyServer } from '../server.mjs'

async function act(page, ...actions) {
  await page.evaluate(steps => {
    for (const step of steps) {
      const [selector, value] = Array.isArray(step) ? step : [step]
      const el = document.querySelector(selector)
      if (!el || el.disabled) throw new Error('Missing or disabled control ' + selector)
      if (value === undefined) el.click()
      else {
        el.value = value
        el.dispatchEvent(new Event('input', { bubbles: true }))
      }
    }
  }, actions)
}

function expectElement(page, selector, text) {
  const target = page.locator(selector)
  return (text ? target.filter({ hasText: text }) : target).first().waitFor({ state: 'attached' })
}

// Let each scene and posture reach the next frame before moving again. This
// keeps the test within the same input rate limit as a human player.
const frame = page => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve())))

function settled(page) {
  return Promise.all([
    expectElement(page, '#loading[hidden]'),
    expectElement(page, '#labels .bubble.own'),
    page.waitForFunction(() => /[?]room=[A-Z2-9]{6}$/.test(location.search)),
  ])
}

test('two friends can dress up, join, move, focus, message, explore and keep their progress', { timeout: 200_000 }, async t => {
  assert.ok(existsSync(new URL('../dist/index.html', import.meta.url)), 'Run npm run build first.')
  const dataDir = await mkdtemp(join(tmpdir(), 'study-app-'))
  // Start at noon to avoid a calendar transition. Jump the server clock ONLY
  // for the final Pomodoro, after the stopwatch has already been recorded.
  let shift = new Date().setUTCHours(12, 0, 0, 0) - Date.now()
  const server = createStudyServer({ dataDir, now: () => Date.now() + shift })
  let browser
  const errors = []
  t.after(async () => {
    if (errors.length) t.diagnostic(errors.join('\n'))
    await browser?.close()
    await server.close()
    await rm(dataDir, { recursive: true, force: true })
  })
  server.http.listen(0, '127.0.0.1')
  await once(server.http, 'listening')
  const url = 'http://127.0.0.1:' + server.http.address().port
  browser = await chromium.launch({
    channel: process.platform === 'win32' && !existsSync(chromium.executablePath()) ? 'msedge' : undefined,
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--mute-audio'],
  })
  async function open() {
    const page = await browser.newPage({ viewport: { width: 640, height: 460 }, timezoneId: 'UTC' })
    page.setDefaultTimeout(25_000)
    page.on('pageerror', error => errors.push(String(error.stack)))
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text().slice(0, 500)) })
    // Keep two full WebGL worlds affordable on software rendering in CI.
    await page.addInitScript(() => {
      const request = window.requestAnimationFrame.bind(window)
      window.requestAnimationFrame = callback => setTimeout(() => request(callback), 350)
    })
    await page.goto(url)
    try {
      await settled(page)
    } catch (error) {
      t.diagnostic(page.url() + ' ' + await page.locator('body').innerText())
      throw error
    }
    return page
  }
  const a = await open()
  const code = new URL(a.url()).searchParams.get('room')
  const look = { species: 'graycat', hat: 'cap', glasses: 'hearts', outfit: 'overalls', scarf: 'cherry' }
  await act(a, '#wardrobe', ['#nickname', 'Fern'], ['#goal', 'Finish 3 chapters'],
    ...Object.entries(look).flatMap(([tab, id]) => ['#tabs [data-key=' + tab + ']', '.pieces [data-value=' + id + ']']),
    '#colors [data-dye="7dd8d2"]', '#saveLook')
  look.scarfColor='7dd8d2'
  await expectElement(a, '#name', 'Fern')
  await expectElement(a, '#overlay[hidden]')
  const prefs = page => page.evaluate(() => JSON.parse(localStorage.getItem('study.profile')))
  assert.deepEqual((await prefs(a)).look, look)
  await act(a, '#studio', '#poses [data-key=wave]', '#shutter')
  await expectElement(a, '#panel .passport')
  assert.equal((await prefs(a)).pose, 'wave')
  await act(a, '#close', '#invite')
  assert.equal(await a.locator('.inviteCode b').textContent(), code)
  await act(a, '#close')

  const b = await open()
  assert.notEqual(b.url(), a.url())
  await act(b, '#invite', ['#code', code.toLowerCase()], '#join button')
  await Promise.all([a, b].map(p => expectElement(p, '#count', '2 here')))
  assert.equal(a.url(), b.url())
  await expectElement(b, '#labels .bubble:not(.own)', 'Fern')
  await act(b, '#labels .bubble:not(.own)')
  await expectElement(b, '.details', 'Finish 3 chapters')
  await act(a, '#passport','#planPreview')
  await expectElement(a, '#dailyTasks form')
  await act(a, ['#dailyTasks input','Practice <vectors>'], '#dailyTasks form button')
  await expectElement(b, '#planPreview', 'Practice <vectors>')
  await act(b, '#planPreview')
  await expectElement(b, '#dailyTasks .planItem input:disabled')
  assert.equal(await b.locator('#planContent form').count(),0)
  await act(a, ['#weeklyTasks input','Read two chapters'], '#weeklyTasks form button')
  await expectElement(b, '#weeklyTasks .planItem', 'Read two chapters')
  await act(a, '#dailyTasks .planItem input')
  await expectElement(b, '#dailyTasks .planItem input:checked')
  await act(a, '#dailyTasks .planEdit', ['.planItem form input','Practice vectors'], '.planItem form button')
  await expectElement(b, '#dailyTasks .planItem', 'Practice vectors')
  await act(a, '#nextWeek')
  await expectElement(a, '#weeklyTasks .planEmpty')
  await act(a, ['#weeklyTasks input','Revision'], '#weeklyTasks form button')
  await expectElement(a, '#weeklyTasks .planItem', 'Revision')
  await act(a, '#prevWeek')
  await expectElement(a, '#dailyTasks .planItem input:checked')
  await act(a, '#weeklyTasks .planRemove', '.confirmRemove')
  await expectElement(b, '#weeklyTasks .planEmpty')
  await act(a, '#toPassport')
  await expectElement(a, '#planPreview', 'Today 1/1')
  await act(a, '#close')
  await act(b, '#close', '#passport', '#planPreview')
  await expectElement(b, '#dailyTasks .planEmpty')
  await act(b, '#close')
  const partner = '#labels .tag:has(.bubble:not(.own))'
  const before = await a.locator(partner).evaluate(el => el.style.transform)
  await b.keyboard.down('s')
  try {
    await a.waitForFunction(([query, prev]) => {
      const transform = document.querySelector(query)?.style.transform
      return transform && transform !== prev
    }, [partner, before])
  } finally {
    await b.keyboard.up('s')
  }
  await act(a, '#emotes', '[data-emote=hug]')
  await expectElement(b, partner + ' .effect')
  await act(a, '#emotes', '[data-emote=kiss]')
  await expectElement(b, partner + ' .effect', '💋')

  await act(a, '#study', ['#subject', 'Algebra'], '#tool [data-key=laptop]', '#focus [data-key=focus]', '#start')
  await expectElement(a, '#live:not([hidden])', 'Algebra')
  await expectElement(b, partner + ' small', 'Working · Studied for')
  await act(b, '#chat', ['#send input', 'Unsent draft'])
  await expectElement(a, partner + ' .typing i:nth-child(3)')
  assert.equal(await a.locator('body').filter({hasText:'Unsent draft'}).count(),0)
  await a.locator(partner + ' .typing').waitFor({state:'detached'})
  await act(b, ['#send input', 'You can do it <3'], '#send button')
  await expectElement(a, '#chat b:not([hidden])', '1')
  assert.equal(await a.locator(partner+' .typing').count(),0)
  await act(a, '#chat')
  await expectElement(a, '#messages span', 'You can do it <3')
  await act(a, ['#send input', 'Thanks!'], '#send button')
  await expectElement(b, '#messages span', 'Thanks!')
  await act(a, '#chatClose', '#prefs', '#presence [data-key=dnd]')
  await expectElement(a, '#status', 'Do Not Disturb')
  await expectElement(b, partner + ' .bubble', 'Do Not Disturb')
  await act(a, '#close')
  await act(b, ['#send input', 'Read this later'])
  await expectElement(b, '.tag:has(.own) .typing')
  await frame(a)
  assert.equal(await a.locator(partner+' .typing').count(),0)
  await act(b, '#send button')
  await expectElement(b, '#messages span', 'Read this later')
  await act(b, '#chatClose', '#labels .bubble:not(.own)')
  await expectElement(b, '.log .working', 'Algebra')
  await expectElement(b, '#currentTime', /^(?!00:00)\d\d:\d\d$/)
  assert.equal(await a.locator('#chat b').evaluate(el => el.hidden), true)
  assert.equal(await a.locator(partner + ' .saying').filter({ hasText: 'Read this later' }).count(), 0)
  await act(a, '#chat')
  await expectElement(a, '#messages span', 'Read this later')
  await act(a, '#chatClose', '#study', '#stop')
  await expectElement(a, '#panelTitle', 'Session complete')
  await expectElement(a, '#stars span', '1')
  await expectElement(a, '#streak span', '1')
  await expectElement(b, partner + ' .bubble:not(:has(small))')
  assert.equal(await b.locator('.log .working').count(),0,'Open passports show the finished session.')
  await act(b, '#close', '#labels .bubble:not(.own)')
  await expectElement(b, '.log .item:not(.working)', 'Algebra')
  assert.notEqual(await b.locator('#profileWeek').textContent(), '0m')
  await act(b, '#flip')
  await expectElement(b, '.metrics', '1 ★')
  await act(b, '#close')
  await act(a, '#walk')
  await expectElement(a, '#sit[title="Sit down"]')

  const zones = {
    garden: 'Bloom Garden', plaza: 'Clover Plaza', classroom: 'Classroom',
    room: 'My Room', street: 'Biscuit Street', cafe: 'Honey Café',
  }
  for (const [id, name] of Object.entries(zones)) {
    await act(a, '#map', '[data-place=' + id + ']')
    await expectElement(a, '#zone', name)
    await expectElement(a, '#overlay[hidden]')
    await expectElement(b, '#count', id === 'cafe' ? '2 here' : '1 here')
    await expectElement(a, '#labels .seat-hint')
    await frame(a)
    await act(a, '#sit')
    await expectElement(a, '#sit[title="Stand up"]')
    await frame(a)
    await act(a, '#sit')
    await expectElement(a, '#sit[title="Sit down"]')
    await frame(a)
  }
  await a.reload()
  await settled(a)
  await expectElement(a, '#count', '2 here')
  await expectElement(a, '#name', 'Fern')
  assert.deepEqual((await prefs(a)).look, look)
  await act(a, '#passport')
  await expectElement(a, '.log .item', 'Algebra')
  await expectElement(a, '#planPreview', 'Today 1/1')
  await act(a, '#planPreview', '#nextWeek')
  await expectElement(a, '#weeklyTasks .planItem', 'Revision')
  await act(a, '#close')

  await act(b, '#study', ['#subject', 'Reading'], '#tool [data-key=notebook]', '#clock [data-key=pomodoro]',
    ['#minutes', '1'], ['#rest', '1'], '#start')
  await expectElement(b, '#live:not([hidden])', 'Reading')
  await expectElement(a, partner + ' small', 'Working')
  shift += 65_000
  await expectElement(b, '#restNow')
  await expectElement(b, '.summary', '1 min focused')
  await act(b, '#restNow')
  await expectElement(b, '#live:not([hidden])', 'Break')
  await act(b, '#live', '#walk')
  await expectElement(b, '#sit[title="Sit down"]')
  await act(b, '#invite', '#create')
  await expectElement(a, '#count', '1 here')
  await expectElement(b, '#count', '1 here')
  assert.notEqual(b.url(), a.url())
  assert.deepEqual(errors, [])
})
