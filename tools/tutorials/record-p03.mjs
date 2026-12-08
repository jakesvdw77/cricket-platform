// P03 "Parent Guide, 3 of 5: Every week": ONE continuous phone take (390 x 844) of the REAL journey as Jordan on the demo club.
// Scene i runs for its narration plus a pause (durations.json); at(ms) schedules actions from the scene start. Same layout as record-p01a.mjs.
// Before a take: the local scratch backend and Vite running, Jordan linked to Riley (video 2 done), `demo-seed-p03.sql` run (open poll unanswered,
// a team manager and a match inside the match-day window), and Jordan's session saved to JORDAN_STATE.
// Run: JORDAN_STATE=... node record-p03.mjs   (TUTORIAL_DIR defaults to ~/Development/cricketlegend-tutorials/P03-every-week)
import { chromium } from '../../ui/node_modules/playwright/index.mjs'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
const tools = path.dirname(fileURLToPath(import.meta.url))
const here = process.env.TUTORIAL_DIR ?? path.join(os.homedir(), 'Development', 'cricketlegend-tutorials', 'P03-every-week')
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
await recordCard(1, 'card-title-p03.html')
await recordCard(12, 'card-closing-p03.html') // recorded up front, like the title card (recorded after the take it came out 1 second long)

const dir = path.join(here, 'raw-take'); fs.rmSync(dir, { recursive: true, force: true })
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, storageState: STATE, recordVideo: { dir, size: { width: 390, height: 844 } } })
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
  try { await run(at, T(i), mark) } catch (e) { console.log(`scene ${i} action failed: ${e.message.split('\n')[0]}`); process.exitCode = 1 }
  const rest = t0 + T(i) - Date.now()
  if (rest > 0) await sleep(rest)
  console.log(`scene ${i}: ${Date.now() - t0} ms (target ${T(i)})`)
}
// A short gap before each page load keeps the load out of the end of the previous scene's clip (the clip and the take drift by a fraction of a second).
const go = async (url) => { await sleep(1000); await page.goto(url) }
const tap = async (locator) => { await spotlight(locator); await sleep(350); await locator.click() }
const base = () => page.url().replace(/(\/account\/players\/[^/]+)\/.*/, '$1')

// Riley's key: the player the parent holds (read from the Hub URL after the first load).
const RILEY = 'http://demo.localhost:5173/account/players/83fe7d5a-5eae-4a10-ba32-c8b85fd68237'
const menuTo = async (re) => { await tap(page.getByRole('button', { name: 'Menu', exact: true })); await sleep(900); await tap(page.getByRole('button', { name: re }).first()) }
const settle = async (ms = 700) => sleep(ms)
// The Hub scrolls inside a container, not the window: scroll the first scrollable element (top = 0 returns to the top).
const scrollMain = (top, smooth = true) => page.evaluate(([to, behavior]) => {
  const el = [...document.querySelectorAll('*')].find((e) => { const o = getComputedStyle(e).overflowY; return (o === 'auto' || o === 'scroll') && e.scrollHeight > e.clientHeight + 40 })
  ;(el ?? window).scrollTo({ top: to, behavior })
}, [top, smooth ? 'smooth' : 'auto'])

// 2. Home: the Polls card; then the menu and the pill.
await page.goto(`${RILEY}/home`); await page.getByText('Answer Now').first().waitFor(); await settle(900)
await scene(2, async (at, t, mark) => {
  mark()
  await at(1500); await spotlight(page.getByText('Answer Now').first())
  await at(7200); await tap(page.getByRole('button', { name: 'Menu', exact: true }))
  await at(10500); await spotlight(page.getByRole('button', { name: /^Polls, 1 new/ }))
})
// 3. Polls: answer for Riley.
await scene(3, async (at, t) => {
  await at(400); await tap(page.getByRole('button', { name: /^Polls, 1 new/ }))
  await page.getByRole('button', { name: 'Available', exact: true }).first().waitFor()
  await at(3800); await tap(page.getByRole('button', { name: 'Available', exact: true }).first())
})
// 4. Recently Closed (missed a poll: contact the club manager), then Responses.
await scene(4, async (at, t) => {
  await at(900); await tap(page.getByRole('tab', { name: /^Recently Closed/ }).or(page.getByText(/^Recently Closed/)).first())
  await at(Math.round(t * 0.5)); await tap(page.getByRole('tab', { name: /^Responses/ }).or(page.getByText(/^Responses/)).first())
  await at(Math.round(t * 0.78)); await spotlight(page.getByText(/Available/).first())
})
// 5. Schedule, Matches.
await scene(5, async (at, t) => {
  await at(500); await tap(page.getByRole('button', { name: 'Menu', exact: true })); await sleep(900)
  await tap(page.getByRole('button', { name: /^Schedule/ }).first())
  await page.getByRole('link', { name: /Riverside/ }).first().waitFor()
  await at(5000); await spotlight(page.getByRole('link', { name: /Riverside/ }).first())
})
// 6. Calendar.
await scene(6, async (at, t) => {
  await at(500); await tap(page.getByRole('tab', { name: 'Calendar' }).or(page.getByRole('button', { name: 'Calendar' })).first())
  await page.getByLabel(/8 December 2026, 1 match/).waitFor()
  await at(2200); await spotlight(page.getByLabel(/8 December 2026, 1 match/))
  await at(3800); await spotlight(page.getByLabel(/12 December 2026, 1 match/))
})
// 7. A match: when, where, selected, Get Directions, the weather.
await scene(7, async (at, t) => {
  await at(300); await tap(page.getByRole('tab', { name: 'Matches' }).or(page.getByRole('button', { name: 'Matches' })).first())
  await at(1500); await tap(page.getByRole('link', { name: /Riverside/ }).first())
  await page.getByText('Your status').first().waitFor()
  await at(3600); await spotlight(page.getByText('Where', { exact: true }).first())
  await at(5400); await spotlight(page.getByText('Selected', { exact: true }).first())
  await at(7600); await spotlight(page.getByRole('button', { name: 'Get Directions' }))
  await at(t - 3000); await spotlight(page.locator('[data-testid="match-weather-panel"]'))
})
// 8. The line-up.
await scene(8, async (at, t) => {
  await at(600); await scrollMain(520)
  await at(2600); await spotlight(page.getByText('S. Taylor').first())
})
// 9. Match-Day Contact.
await scene(9, async (at, t) => {
  await scrollMain(0)
  await at(1200); await spotlight(page.locator('[data-testid="match-day-contact"]'))
  await at(4600); await tap(page.getByRole('button', { name: /Show Number/ }))
  await page.getByText('Call Number').first().waitFor()
  await at(t - 2200); await spotlight(page.getByText('Call Number').first())
})
// 10. Notifications.
await scene(10, async (at, t, mark) => {
  await page.getByRole('button', { name: 'Close' }).click().catch(() => {}); await sleep(700)
  mark()
  await at(500); await tap(page.getByRole('button', { name: 'Menu', exact: true })); await sleep(900)
  await tap(page.getByRole('button', { name: /^Notifications/ }).first())
  await page.getByText(/Nets this Thursday/i).first().waitFor()
  await at(4500); await spotlight(page.getByText(/Nets this Thursday/i).first())
  await at(7400); await tap(page.getByRole('tab', { name: 'History' }).or(page.getByRole('button', { name: 'History' })).first())
})
// 11. A general closing line over the home page.
await go(`${RILEY}/home`); await page.getByText('RILEY HOLLIS', { exact: false }).first().waitFor(); await settle(1000)
await scene(11, async (at, t, mark) => { mark() })

// The last scene is followed by a tail: closing the recording cuts the end of the take, which showed as a white frame and a clipped last sentence.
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
