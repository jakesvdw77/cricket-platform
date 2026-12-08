// B01 "Bonus: a tour on the computer": ONE continuous desktop take (1280 x 720) of the REAL journey as Jordan on the demo club.
// Scene i runs for its narration plus a pause (durations.json); at(ms) schedules actions from the scene start. Same layout as record-p01a.mjs.
// Before a take: the local scratch backend and Vite running, Jordan linked to Riley (video 2 done), `demo-reset-p02a-jordan.sql` run (three finished matches with scorecards), and Jordan's session saved to JORDAN_STATE.
// Run: JORDAN_STATE=... node record-b01.mjs   (TUTORIAL_DIR defaults to ~/Development/cricketlegend-tutorials/B01-desktop-tour)
import { chromium } from '../../ui/node_modules/playwright/index.mjs'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
const tools = path.dirname(fileURLToPath(import.meta.url))
const here = process.env.TUTORIAL_DIR ?? path.join(os.homedir(), 'Development', 'cricketlegend-tutorials', 'B01-desktop-tour')
const durations = JSON.parse(fs.readFileSync(path.join(here, 'durations.json'), 'utf8'))
const SITE = 'http://demo.localhost:5173'
const STATE = process.env.JORDAN_STATE
if (!STATE) throw new Error('Set JORDAN_STATE (saved session).')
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


const browser = await chromium.launch({ headless: true })
fs.mkdirSync(path.join(here, 'clips'), { recursive: true })
async function recordCard(i, file) {
  const cdir = path.join(here, `raw-card-${i}`); fs.rmSync(cdir, { recursive: true, force: true })
  const cctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: cdir, size: { width: 1280, height: 720 } } })
  const cpage = await cctx.newPage()
  await cpage.goto(pathToFileURL(path.join(tools, 'cards', file)).href)
  await sleep(500)
  await sleep(Math.round(durations[i] * 1000) + PAD)
  const v = cpage.video(); await cctx.close()
  fs.copyFileSync(await v.path(), path.join(here, 'clips', `scene${i}.webm`))
  fs.writeFileSync(path.join(here, 'clips', `scene${i}.json`), JSON.stringify({ start: 0.5 }))
  console.log(`card scene ${i} recorded`)
}
await recordCard(1, 'card-title-b01.html')
await recordCard(9, 'card-closing-b01.html') // recorded up front, like the title card (recorded after the take it came out 1 second long)

const dir = path.join(here, 'raw-take'); fs.rmSync(dir, { recursive: true, force: true })
const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, storageState: STATE, recordVideo: { dir, size: { width: 1280, height: 720 } } })
await context.addInitScript(tapMarker)
await context.addInitScript(blurDob)
// No white flash while a page loads: the document is the app's dark green from the first paint.
await context.addInitScript(() => { const paint = () => { if (document.documentElement) document.documentElement.style.background = '#0b2d1d' }; paint(); new MutationObserver(paint).observe(document, { childList: true }) })
const page = await context.newPage()
const started = Date.now()
const starts = {}
const T = (i) => Math.round(durations[i] * 1000) + PAD
async function scene(i, run) {
  let t0 = Date.now(); starts[i] = (t0 - started) / 1000
  const at = async (ms) => { const w = t0 + ms - Date.now(); if (w > 0) await sleep(w) }
  const mark = () => { t0 = Date.now(); starts[i] = (t0 - started) / 1000 }
  try { await run(at, T(i), mark) } catch (e) { console.log(`scene ${i} action failed: ${e.message.split('\n').slice(0,3).join(' | ')}`); process.exitCode = 1 }
  const rest = t0 + T(i) - Date.now()
  if (rest > 0) await sleep(rest)
  console.log(`scene ${i}: ${Date.now() - t0} ms (target ${T(i)})`)
}
// A short gap before each page load keeps the load out of the end of the previous scene's clip (the clip and the take drift by a fraction of a second).
const go = async (url) => { await sleep(1000); await page.goto(url) }
const tap = async (locator) => { await spotlight(locator); await sleep(350); await locator.click() }
const base = () => page.url().replace(/(\/account\/players\/[^/]+)\/.*/, '$1')

// Riley's key: the player the parent holds.
const SITE_ACCOUNT = `${SITE}/account`
const RILEY = `${SITE}/account/players/83fe7d5a-5eae-4a10-ba32-c8b85fd68237`
const nav = (re) => page.getByRole('button', { name: re }).or(page.getByRole('link', { name: re })).first()

await page.goto(SITE_ACCOUNT); await page.getByText('RILEY HOLLIS', { exact: false }).first().waitFor(); await sleep(900)
// 2. The Player Hub and the Account page.
await scene(2, async (at, t, mark) => {
  mark()
  await at(3500); await tap(nav(/^Account$/i))
  await page.getByText('PREFERENCES', { exact: false }).first().waitFor()
  await at(Math.round(t * 0.5)); await spotlight(page.getByText('FOLLOWING', { exact: true }).first())
  await at(Math.round(t * 0.75)); await spotlight(page.getByText('PREFERENCES', { exact: true }).first())
})
// 3. Open Riley: the menu on the left and Home.
await scene(3, async (at, t) => {
  await at(500); await tap(nav(/Back to players/i)); await page.getByText('RILEY HOLLIS', { exact: false }).first().waitFor()
  await at(2500); await tap(nav(/^Riley Hollis/i))
  await nav(/^Polls/).waitFor()
  await at(6000); await spotlight(page.getByRole('button', { name: /^Polls/ }).first())
  await at(Math.round(t * 0.6)); await spotlight(page.getByText('FIRST XI V NORTHSIDE CC', { exact: true }).first())
})
// 4. A pass through the menu (a parent item opens its own sub menu, so Back To Menu follows it).
const backToMenu = async () => { const b = page.getByRole('button', { name: /^Back to menu/i }).first(); if (await b.isVisible().catch(() => false)) { await tap(b); await sleep(700) } }
await scene(4, async (at, t) => {
  await at(1200)
  for (const name of [/^Polls/, /^Schedule/, /^Results/, /^Stats/, /^Notifications/, /^Club/, /^Profile/]) {
    await tap(nav(name)); await sleep(1300); await backToMenu()
  }
})
// 5. Stats: the expand button on a card (only on a computer).
await scene(5, async (at, t) => {
  await at(500); await tap(nav(/^Stats/)); await page.getByRole('button', { name: 'Expand Matches Played' }).waitFor()
  await at(4500); await tap(page.getByRole('button', { name: 'Expand Matches Played' }))
  await sleep(1800)
  await at(Math.round(t * 0.78))
  const close = page.getByRole('button', { name: /^Close/i }).first()
  if (await close.isVisible().catch(() => false)) await tap(close); else await page.keyboard.press('Escape')
})
// 6. Collapse, open and pin the menu.
await scene(6, async (at, t) => {
  await at(300); await backToMenu(); await tap(nav(/^Home$/i)); await nav(/^Polls/).waitFor()
  await at(2200); await tap(page.getByRole('button', { name: 'Collapse menu' }))
  await sleep(700); await page.mouse.move(640, 420)
  await at(Math.round(t * 0.5)); await tap(page.getByRole('button', { name: 'Open menu' }))
  await sleep(1300); await tap(page.getByRole('button', { name: 'Keep menu open' }))
})
// 7. The ticker.
await scene(7, async (at, t) => {
  await at(800); await spotlight(page.getByText(/^Next:/).first())
  await at(Math.round(t * 0.6)); await tap(page.getByRole('button', { name: 'Pause Ticker' }))
})
// 8. Back to players.
await scene(8, async (at, t) => {
  await at(700); await tap(nav(/^Home$/i)); await nav(/Back to players/i).waitFor()
  await at(2500); await tap(nav(/Back to players/i))
})

await sleep(3000)
const video = page.video()
await context.close()
const file = await video.path()
for (const i of Object.keys(starts)) {
  fs.copyFileSync(file, path.join(here, 'clips', `scene${i}.webm`))
  fs.writeFileSync(path.join(here, 'clips', `scene${i}.json`), JSON.stringify({ start: starts[i] }))
}
await browser.close()
console.log('take saved:', Object.keys(starts).length, 'scenes')
