// S01s "Stats overview": a phone take (390 x 844) of the REAL stats pages as Jamie Cole (adult player) on the demo club.
// Scene i runs for its narration plus a pause (durations.json); at(ms) schedules actions from the scene start. Same layout as record-s01.mjs.
// Before a take (demo-seed*.sql, demo-sections.sql, demo-hub-content.sql, demo-seed-vet-parent.sql applied): the local scratch backend and Vite running, Hannah scorer-only (run demo-s01-hannah-parent-undo.sql), the First XI side announced on her match,
// and her session saved to HANNAH_STATE (login-capture.mjs). The take links her as a parent itself for scene 5 and undoes it at the end.
// Run: HANNAH_STATE=... node record-s01.mjs   (TUTORIAL_DIR defaults to ~/Development/cricketlegend-tutorials/S01s-stats-overview)
import { chromium } from '../../ui/node_modules/playwright/index.mjs'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
const tools = path.dirname(fileURLToPath(import.meta.url))
const here = process.env.TUTORIAL_DIR ?? path.join(os.homedir(), 'Development', 'cricketlegend-tutorials', 'S01s-stats-overview')
const durations = JSON.parse(fs.readFileSync(path.join(here, 'durations.json'), 'utf8'))
const SITE = 'http://demo.localhost:5173'
const STATE = process.env.JAMIE_STATE ?? path.join(here, 'state.json') // saved by login-capture.mjs
const PAD = 1200
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
// Demo database changes the product would make for the club (the club manager approving a request); the local demo database only.
const sql = (q) => execFileSync('docker', ['exec', 'database_db_1', 'psql', '-U', 'cricket', '-d', 'cricketlegend_platform_164', '-v', 'ON_ERROR_STOP=1', '-q', '-c', q])

// Rule 3a: dates of birth are blurred wherever they show.
const blurDob = () => {
  const run = () => {
    document.querySelectorAll('input[type=date]').forEach((e) => { e.style.filter = 'blur(7px)' })
    document.querySelectorAll('div,p,span').forEach((e) => { if (e.children.length === 0 && /^\d{1,2} \w{3} (19|20)\d\d( \(age \d+\))?$/.test((e.textContent || '').trim())) e.style.filter = 'blur(7px)' })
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




// Jamie's Hub address holds a key that changes when his link is re-created, so it is read from where /account lands.
let HUB = `${SITE}/account/players/unknown`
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
await recordCard(1, 'card-title-s01s.html')
await recordCard(8, 'card-closing-s01s.html')

// One take per login. Scene i runs for its narration plus a pause; at(ms) schedules actions from the scene start.
async function take(name, stateFile, run) {
  const dir = path.join(here, `raw-${name}`); fs.rmSync(dir, { recursive: true, force: true })
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, storageState: stateFile, recordVideo: { dir, size: { width: 390, height: 844 } } })
  await context.addInitScript(tapMarker)
  await context.addInitScript(blurDob)
  await context.addInitScript(() => { const paint = () => { if (document.documentElement) document.documentElement.style.background = '#0b2d1d' }; paint(); new MutationObserver(paint).observe(document, { childList: true }) })
  const page = await context.newPage()
  const started = Date.now()
  const starts = {}
  const T = (i) => Math.round(durations[i] * 1000) + PAD
  async function scene(i, play) {
    let t0 = Date.now(); starts[i] = (t0 - started) / 1000
    const at = async (ms) => { const w = t0 + ms - Date.now(); if (w > 0) await sleep(w) }
    const mark = () => { t0 = Date.now(); starts[i] = (t0 - started) / 1000 }
    try { await play(at, T(i), mark) } catch (e) { console.log(`scene ${i} action failed: ${e.message.split('\n')[0]}`); process.exitCode = 1 }
    const rest = t0 + T(i) - Date.now()
    if (rest > 0) await sleep(rest)
    console.log(`scene ${i}: ${Date.now() - t0} ms (target ${T(i)})`)
  }
  const tap = async (locator) => { await spotlight(locator); await sleep(350); await locator.click() }
  const go = async (route, ready) => { await page.goto(`${HUB}/${route}`); await ready.first().waitFor(); await sleep(700) }
  try { await run({ page, scene, tap, go }) } finally {
    const video = page.video()
    await context.close()
    const file = await video.path()
    for (const i of Object.keys(starts)) {
      fs.copyFileSync(file, path.join(here, 'clips', `scene${i}.webm`))
      fs.writeFileSync(path.join(here, 'clips', `scene${i}.json`), JSON.stringify({ start: starts[i] }))
    }
    console.log(`${name} take saved:`, Object.keys(starts).length, 'scenes')
  }
}

await take('jamie', STATE, async ({ page, scene, tap, go }) => {
  await page.goto(`${SITE}/account`); await page.waitForURL(/\/account\/players\//); HUB = page.url().replace(/(\/account\/players\/[^/]+)\/.*/, '$1')
  const text = (t) => page.getByText(t, { exact: false })
  const tabLike = (name) => page.getByRole('tab', { name, exact: true }).or(page.getByRole('link', { name, exact: true })).or(page.getByRole('button', { name, exact: true })).first()
  // 2. Stats from the menu: the three pages.
  await go('home', text('JAMIE COLE').or(text('Jamie Cole')))
  await scene(2, async (at, t, mark) => {
    mark()
    await at(700); await tap(page.getByRole('button', { name: /menu/i }).first())
    await at(2200); await tap(page.getByRole('button', { name: /^stats/i }).or(page.getByText(/^stats$/i)).first())
    await page.getByText('Team Stats').first().waitFor()
    await at(6000); await spotlight(tabLike('Player Stats'))
    await at(7500); await spotlight(tabLike('Team Stats'))
    await at(9200); await spotlight(tabLike('Leaderboards'))
  })
  // 3. The season and the Filters sheet.
  await go('stats/mine', text('Player Stats').first())
  await scene(3, async (at, t, mark) => {
    mark()
    await at(900); await spotlight(page.getByRole('combobox').first().or(page.getByText('2026/27').first()))
    await at(3500); await tap(page.getByRole('button', { name: /Filters/ }).first())
    await at(6500); await spotlight(page.getByRole('button', { name: /Show \d+ results/ }))
    await at(8800); await spotlight(page.getByText('Reset', { exact: true }).first())
    await at(t - 900); await page.getByRole('button', { name: /Show \d+ results/ }).click()
  })
  // 4. The section pills.
  await scene(4, async (at, t, mark) => {
    mark()
    await at(1500); await spotlight(tabLike('Summary'))
    await at(3800); await tap(tabLike('Batting'))
    await at(5400); await tap(tabLike('Bowling'))
    await at(6800); await tap(tabLike('Fielding'))
    await at(8200); await tap(tabLike('Teammate'))
    await at(9600); await tap(tabLike('Summary'))
  })
  // 5. A card and its back.
  await scene(5, async (at, t, mark) => {
    mark()
    await at(400); await page.getByTestId('card-mine.sum-matches').evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'center' }))
    await at(1800); await spotlight(page.getByTestId('card-mine.sum-matches'))
    await at(4500); await tap(page.getByTestId('card-mine.sum-matches-flip-card-flip'))
    await at(8500); await page.getByTestId('card-mine.sum-matches-flip-card-flip').click({ force: true }) // on the back the hit check stalls; the app takes the click
  })
  // 6. The "Based on N of N results" line.
  await scene(6, async (at, t, mark) => {
    mark()
    await at(1500); await spotlight(page.getByTestId('card-mine.sum-matches').getByText(/Based on/).first())
    await at(8500); await tap(tabLike('Batting'))
    await at(10500); await spotlight(page.getByTestId('card-mine.bands').getByText(/Based on/).first())
  })
  // 7. Colour: bands (green, amber, coral) on the Batting page.
  await scene(7, async (at, t, mark) => {
    mark()
    await at(500); await page.getByTestId('card-mine.bands').evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'center' }))
    await at(2000); await spotlight(page.getByTestId('card-mine.bands'))
    await at(6500); await spotlight(page.getByTestId('card-mine.season'))
  })
})
await browser.close()
