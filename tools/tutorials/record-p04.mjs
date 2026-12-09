// P04 "Parent Guide, 4 of 5: After the game": ONE continuous phone take (390 x 844) of the REAL journey as Jordan on the demo club.
// Scene i runs for its narration plus a pause (durations.json); at(ms) schedules actions from the scene start. Same layout as record-p01a.mjs.
// Before a take: the local scratch backend and Vite running, Jordan linked to Riley (video 2 done), `demo-seed-p04.sql` run (three finished matches with scorecards), and Jordan's session saved to JORDAN_STATE.
// Run: JORDAN_STATE=... node record-p04.mjs   (TUTORIAL_DIR defaults to ~/Development/cricketlegend-tutorials/P04-after-the-game)
import { chromium } from '../../ui/node_modules/playwright/index.mjs'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
const tools = path.dirname(fileURLToPath(import.meta.url))
const here = process.env.TUTORIAL_DIR ?? path.join(os.homedir(), 'Development', 'cricketlegend-tutorials', 'P04-after-the-game')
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
await recordCard(1, 'card-title-p04.html')
await recordCard(9, 'card-closing-p04.html') // recorded up front, like the title card (recorded after the take it came out 1 second long)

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

// Riley's key: the player the parent holds.
const RILEY = 'http://demo.localhost:5173/account/players/83fe7d5a-5eae-4a10-ba32-c8b85fd68237'
const settle = async (ms = 700) => sleep(ms)
const scrollMain = (top, smooth = true) => page.evaluate(([to, behavior]) => {
  const el = [...document.querySelectorAll('*')].find((e) => { const o = getComputedStyle(e).overflowY; return (o === 'auto' || o === 'scroll') && e.scrollHeight > e.clientHeight + 40 })
  ;(el ?? window).scrollTo({ top: to, behavior })
}, [top, smooth ? 'smooth' : 'auto'])
const tab = (name) => page.getByRole('tab', { name }).or(page.getByRole('button', { name })).first()

// 2. Results (from the home page, through the menu): the form strip, then a result card.
await page.goto(`${RILEY}/home`); await page.getByText('RILEY HOLLIS', { exact: false }).first().waitFor(); await settle(900)
await scene(2, async (at, t, mark) => {
  mark()
  await at(500); await tap(page.getByRole('button', { name: 'Menu', exact: true })); await sleep(900)
  await tap(page.getByRole('button', { name: /^Results/ }).first())
  await page.getByText('RECENT FORM', { exact: false }).first().waitFor()
  await at(5200); await spotlight(page.getByText('RECENT FORM', { exact: false }).first())
  await at(9500); await spotlight(page.getByText('LATEST RESULT', { exact: false }).first())
})
// 3. A result: Riley's game and the scorecard.
await scene(3, async (at, t) => {
  await at(500); await tap(page.getByRole('button', { name: /Open the result: v Southside/ }).or(page.getByRole('link', { name: /Open the result: v Southside/ })).first())
  await page.getByText("RILEY'S GAME", { exact: false }).first().waitFor()
  await at(2800); await spotlight(page.getByText("RILEY'S GAME", { exact: false }).first())
  await at(5200); await scrollMain(560)
})
// 4. Player Stats, Summary: a card flips.
await scene(4, async (at, t) => {
  await at(400); await tap(page.getByRole('button', { name: 'Menu', exact: true })); await sleep(900)
  await tap(page.getByRole('button', { name: /^Stats/ }).first())
  await page.getByRole('button', { name: /Flip Leagues Played/ }).waitFor()
  await at(5000); await tap(page.getByRole('button', { name: /Flip Leagues Played/ }))
})
// 5. Batting, then Bowling.
await scene(5, async (at, t) => {
  await at(700); await tap(tab('Batting'))
  await at(Math.round(t * 0.5)); await tap(tab('Bowling'))
})
// 6. Team Stats.
await scene(6, async (at, t) => {
  await at(500); await tap(tab('Team Stats'))
  await page.getByLabel(/First XI won against Southside CC/).first().waitFor()
  await at(5200); await spotlight(page.getByLabel(/First XI won against Southside CC/).first())
})
// 7. Leaderboards: where Riley stands; Filters.
await scene(7, async (at, t) => {
  await at(500); await tap(tab('Leaderboards'))
  await page.getByText('WHERE RILEY STANDS', { exact: false }).first().waitFor()
  await at(3500); await spotlight(page.getByText('WHERE RILEY STANDS', { exact: false }).first())
  await at(Math.round(t * 0.72)); await spotlight(page.getByRole('button', { name: /^Filters/ }))
})
// 8. A general closing line over the home page.
await go(`${RILEY}/home`); await page.getByText('RILEY HOLLIS', { exact: false }).first().waitFor(); await settle(1000)
await scene(8, async (at, t, mark) => { mark() })

// The last scene is followed by a tail: closing the recording cuts the end of the take.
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
