// S01 "Match Scorer Guide": a phone take (390 x 844) of the REAL journey as Hannah Ellis (scorer-only, then also a parent) on the demo club.
// Scene i runs for its narration plus a pause (durations.json); at(ms) schedules actions from the scene start. Same layout as record-p01a.mjs.
// Before a take: the local scratch backend and Vite running, Hannah scorer-only (run demo-s01-hannah-parent-undo.sql), the First XI side announced on her match,
// and her session saved to HANNAH_STATE (login-capture.mjs). The take links her as a parent itself for scene 5 and undoes it at the end.
// Run: HANNAH_STATE=... node record-s01.mjs   (TUTORIAL_DIR defaults to ~/Development/cricketlegend-tutorials/S01-match-scorer)
import { chromium } from '../../ui/node_modules/playwright/index.mjs'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
const tools = path.dirname(fileURLToPath(import.meta.url))
const here = process.env.TUTORIAL_DIR ?? path.join(os.homedir(), 'Development', 'cricketlegend-tutorials', 'S01-match-scorer')
const durations = JSON.parse(fs.readFileSync(path.join(here, 'durations.json'), 'utf8'))
const SITE = 'http://demo.localhost:5173'
const STATE = process.env.HANNAH_STATE
if (!STATE) throw new Error('Set HANNAH_STATE (saved session).')
const PAD = 1200
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
// Demo database changes the product would make for the club (the club manager approving a request); the local demo database only.
const sql = (q) => execFileSync('docker', ['exec', 'database_db_1', 'psql', '-U', 'cricket', '-d', 'cricketlegend_platform_164', '-v', 'ON_ERROR_STOP=1', '-q', '-c', q])

// Rule 3a: dates of birth are blurred wherever they show.
const blurDob = () => {
  const run = () => {
    document.querySelectorAll('input[type=date]').forEach((e) => { e.style.filter = 'blur(7px)' })
    document.querySelectorAll('div,p,span').forEach((e) => { if (e.children.length === 0 && /^\d{1,2} \w{3} 20\d\d( \(age \d+\))?$/.test((e.textContent || '').trim())) e.style.filter = 'blur(7px)' })
  }
  setInterval(run, 250)
}
const tapMarker = () => {
  const dot = document.createElement('div')
  dot.style.cssText = 'position:fixed;z-index:2147483647;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;border:3px solid #e3b341;background:rgba(227,179,65,.25);pointer-events:none;opacity:0;transition:opacity .15s,transform .25s;transform:scale(.6)'
  const add = () => document.documentElement.appendChild(dot)
  if (document.documentElement) add(); else addEventListener('DOMContentLoaded', add)
  addEventListener('mousemove', (e) => { dot.style.left = e.clientX + 'px'; dot.style.top = e.clientY + 'px' }, true)
  addEventListener('mousedown', (e) => { dot.style.left = e.clientX + 'px'; dot.style.top = e.clientY + 'px'; dot.style.opacity = '1'; dot.style.transform = 'scale(1)' }, true)
  addEventListener('mouseup', () => { setTimeout(() => { dot.style.opacity = '0'; dot.style.transform = 'scale(.6)' }, 350) }, true)
}
const GLOW = '@keyframes tutglow{0%,100%{box-shadow:0 0 0 2px #e3b341,0 0 0 0 rgba(227,179,65,.55)}50%{box-shadow:0 0 0 3px #e3b341,0 0 22px 6px rgba(227,179,65,.55)}}'
const spotlight = async (locator) => {
  await locator.evaluate((el, css) => {
    const doc = el.ownerDocument
    // One glow at a time: the previous ones are switched off before the next is lit.
    doc.querySelectorAll('[style*="tutglow"]').forEach((e) => { e.style.animation = '' })
    if (!doc.getElementById('tutglow')) { const s = doc.createElement('style'); s.id = 'tutglow'; s.textContent = css; doc.head.appendChild(s) }
    el.style.animation = 'tutglow 1.4s ease-in-out infinite'; el.style.borderRadius = '8px'
  }, GLOW, { timeout: 4000 }).catch(() => {})
}



const demoDb = (file) => execFileSync('docker', ['exec', '-i', 'database_db_1', 'psql', '-U', 'cricket', '-d', 'cricketlegend_platform_164', '-v', 'ON_ERROR_STOP=1', '-q'], { input: fs.readFileSync(path.join(tools, 'demo', file)) })
const MATCH = `${SITE}/account/scorer/matches/362cc417-d294-1903-2416-8dcaf92cbc89`

const browser = await chromium.launch({ headless: true })
fs.mkdirSync(path.join(here, 'clips'), { recursive: true })
async function recordCard(i, file) {
  const cdir = path.join(here, `raw-card-${i}`); fs.rmSync(cdir, { recursive: true, force: true })
  const cctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, recordVideo: { dir: cdir, size: { width: 390, height: 844 } } })
  const cpage = await cctx.newPage()
  await cpage.goto(pathToFileURL(path.join(tools, 'cards', file)).href)
  await sleep(500)
  await sleep(Math.round(durations[i] * 1000) + PAD)
  const v = cpage.video(); await cctx.close()
  fs.copyFileSync(await v.path(), path.join(here, 'clips', `scene${i}.webm`))
  fs.writeFileSync(path.join(here, 'clips', `scene${i}.json`), JSON.stringify({ start: 0.5 }))
  console.log(`card scene ${i} recorded`)
}
// Scene 3 is a signed-out visit, so it has its own context with no saved session.
async function recordSignedOut(i) {
  const cdir = path.join(here, `raw-signedout-${i}`); fs.rmSync(cdir, { recursive: true, force: true })
  const ctxStart = Date.now()
  const cctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, recordVideo: { dir: cdir, size: { width: 390, height: 844 } } })
  await cctx.addInitScript(tapMarker)
  const cpage = await cctx.newPage()
  await cpage.goto(`${SITE}/account/scorer`)
  const create = cpage.getByRole('link', { name: 'Create an account' })
  await create.waitFor(); await sleep(500)
  const t0 = Date.now()
  await sleep(2200); await spotlight(create)
  const rest = t0 + Math.round(durations[i] * 1000) + PAD - Date.now()
  if (rest > 0) await sleep(rest)
  const v = cpage.video(); await cctx.close()
  fs.copyFileSync(await v.path(), path.join(here, 'clips', `scene${i}.webm`))
  fs.writeFileSync(path.join(here, 'clips', `scene${i}.json`), JSON.stringify({ start: (t0 - ctxStart) / 1000 }))
  console.log(`signed-out scene ${i} recorded`)
}
await recordCard(1, 'card-title-s01.html')
await recordCard(2, 'card-email-s01.html')
await recordSignedOut(3)
await recordCard(12, 'card-closing-s01.html')

const dir = path.join(here, 'raw-take'); fs.rmSync(dir, { recursive: true, force: true })
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, storageState: STATE, recordVideo: { dir, size: { width: 390, height: 844 } } })
await context.addInitScript(tapMarker)
await context.addInitScript(() => { const paint = () => { if (document.documentElement) document.documentElement.style.background = '#0b2d1d' }; paint(); new MutationObserver(paint).observe(document, { childList: true }) })
const page = await context.newPage()
const started = Date.now()
const starts = {}
const T = (i) => Math.round(durations[i] * 1000) + PAD
async function scene(i, run) {
  let t0 = Date.now(); starts[i] = (t0 - started) / 1000
  const at = async (ms) => { const w = t0 + ms - Date.now(); if (w > 0) await sleep(w) }
  const mark = () => { t0 = Date.now(); starts[i] = (t0 - started) / 1000 }
  try { await run(at, T(i), mark) } catch (e) { console.log(`scene ${i} action failed: ${e.message.split('\n')[0]}`); process.exitCode = 1 }
  const rest = t0 + T(i) - Date.now()
  if (rest > 0) await sleep(rest)
  console.log(`scene ${i}: ${Date.now() - t0} ms (target ${T(i)})`)
}
const tap = async (locator) => { await spotlight(locator); await sleep(350); await locator.click() }
const into = (locator) => locator.evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'center' }))
const top = () => page.evaluate(() => { const el = [...document.querySelectorAll('*')].find((e) => { const o = getComputedStyle(e).overflowY; return (o === 'auto' || o === 'scroll') && e.scrollHeight > e.clientHeight + 40 }); (el ?? window).scrollTo({ top: 0, behavior: 'smooth' }) })

try {
  // 4. A person who is only a Match Scorer goes straight to My Matches.
  await page.goto(`${SITE}/post-login`); await page.getByText('First XI v Northside CC').first().waitFor(); await sleep(800)
  await scene(4, async (at, t, mark) => { mark(); await at(1200); await spotlight(page.getByText('First XI v Northside CC').first()) })

  // 5. The same person is also a parent: Choose Profile; Match Scorer is chosen.
  demoDb('demo-s01-hannah-parent.sql')
  await page.goto(`${SITE}/post-login`); await page.getByRole('heading', { name: /Choose Profile/i }).waitFor(); await sleep(700)
  await scene(5, async (at, t, mark) => {
    mark()
    await at(1500); await spotlight(page.getByText('Match Scorer', { exact: true }).first())
    await at(6200); await spotlight(page.getByText('Remember my choice on this device'))
    await at(t - 1600); await tap(page.getByText('Match Scorer', { exact: true }).first())
  })
  await page.getByText('First XI v Northside CC').first().waitFor(); await sleep(600)

  // 6. My Matches: the time access ends; open the match.
  await scene(6, async (at, t, mark) => {
    mark()
    await at(1200); await spotlight(page.getByText(/Access ends/).first())
    await at(3600); await tap(page.getByText('First XI v Northside CC').first())
  })

  // 7. The match page: when and where, Get Directions, the forecast, the playing conditions.
  await page.getByRole('button', { name: 'Show Team' }).waitFor()
  await scene(7, async (at) => {
    await at(1200); await spotlight(page.getByRole('button', { name: 'Get Directions' }))
    await at(3800); await spotlight(page.getByText(/degrees, rain/).first())
    await at(5800); await spotlight(page.getByText('PLAYING CONDITIONS', { exact: false }).first())
  })

  // 8. Teams: batting order, shirt numbers, C and W/K; the other side has no line-up held.
  await scene(8, async (at) => {
    await at(600); await into(page.getByText('Sam Taylor').first())
    await at(3200); await spotlight(page.getByText('Sam Taylor').first())
    await at(6500); await spotlight(page.getByText('W/K').first())
    await at(10500); await into(page.getByText('No line-up held for this team')); await sleep(600); await spotlight(page.getByText('No line-up held for this team'))
  })

  // 9. Scoring and streaming links: type a link, Save, then clear and save.
  await scene(9, async (at) => {
    await at(300); await into(page.getByLabel('Scoring Link'))
    await at(1800); await page.getByLabel('Scoring Link').fill('https://scores.example.com/demo-match')
    await at(3200); await tap(page.getByRole('button', { name: 'Save Links' }))
    await at(5400); await page.getByLabel('Scoring Link').fill('')
    await at(6300); await tap(page.getByRole('button', { name: 'Save Links' }))
  })

  // 10. Show Team: the large batting order, the other side, then Back.
  await scene(10, async (at) => {
    await at(100); await top()
    await at(900); await tap(page.getByRole('button', { name: 'Show Team' }))
    await page.getByText('Alex Morgan').first().waitFor()
    await at(3400); await tap(page.getByRole('button', { name: /^Northside CC$/i }).or(page.getByRole('tab', { name: /Northside/i })).first())
    await at(5000); await tap(page.getByRole('button', { name: 'Back' }).first())
  })

  // 11. What a scorer does not see: held on the match page.
  await scene(11, async (at, t, mark) => { await page.getByRole('button', { name: 'Show Team' }).waitFor(); mark() })
  await sleep(3000)
} finally {
  demoDb('demo-s01-hannah-parent-undo.sql') // Hannah back to scorer only
  const video = page.video()
  await context.close()
  const file = await video.path()
  for (const i of Object.keys(starts)) {
    fs.copyFileSync(file, path.join(here, 'clips', `scene${i}.webm`))
    fs.writeFileSync(path.join(here, 'clips', `scene${i}.json`), JSON.stringify({ start: starts[i] }))
  }
  await browser.close()
  console.log('take saved:', Object.keys(starts).length, 'scenes')
}
