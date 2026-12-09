// S04a "Team Stats: Summary and Batting": a phone take (390 x 844) of the REAL Player Stats pages as Jamie Cole (adult player) on the demo club.
// Scene i runs for its narration plus a pause (durations.json); steps run at fractions of the scene so they follow the real audio lengths. Same layout as record-s01s.mjs.
// Before a take: the demo data and season generator applied (demo-seed*.sql, gen-stats-season.py), the local scratch backend and Vite running, and Jamie's session saved to state.json (login-capture.mjs).

// Run: node record-s04a.mjs   (TUTORIAL_DIR defaults to ~/Development/cricketlegend-tutorials/S04a-team-stats-summary-batting)
import { chromium } from '../../ui/node_modules/playwright/index.mjs'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
const tools = path.dirname(fileURLToPath(import.meta.url))
const here = process.env.TUTORIAL_DIR ?? path.join(os.homedir(), 'Development', 'cricketlegend-tutorials', 'S04a-team-stats-summary-batting')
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
await recordCard(1, 'card-title-s04a.html')
await recordCard(11, 'card-closing-s04a.html')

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
  const tabLike = (name) => page.getByRole('tab', { name, exact: true }).or(page.getByRole('link', { name, exact: true })).or(page.getByRole('button', { name, exact: true })).first()
  const card = (id) => page.getByTestId(`card-team.${id}`)
  const flipBtn = (id) => page.getByTestId(`card-team.${id}-flip-card-flip`)
  const show = async (id) => { await card(id).evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'center' })); await sleep(900); await spotlight(card(id)) }
  // The flip button covers the whole card, and on some cards (Overs Bowled) match links sit on top of its middle, so the click goes to its top-left corner.
  const flip = async (id) => { await spotlight(card(id)); await sleep(350); await flipBtn(id).click({ force: true, position: { x: 6, y: 6 } }) }
  // Timings are fractions of the scene (narration plus pause), so they follow the real audio lengths in durations.json.
  // A scene is a list of steps: [fraction, action]. Each runs at its fraction of the scene.
  const run = (steps) => async (at, t, mark) => { mark(); for (const [f, act] of steps) { await at(Math.round(f * (t - PAD))); await act() } }

  await go('stats/teams', page.getByText('Team Stats').first())
  // 2. Matches Played and Win Rate, each flipped.
  await scene(2, run([[0.04, () => show('sum-matches')], [0.3, () => flip('sum-matches')], [0.45, () => flip('sum-matches')], [0.55, () => show('sum-win-rate')], [0.8, () => flip('sum-win-rate')], [0.95, () => flip('sum-win-rate')]]))
  // 3. Net Run Rate, flipped.
  await scene(3, run([[0.04, () => show('sum-nrr')], [0.7, () => flip('sum-nrr')], [0.94, () => flip('sum-nrr')]]))
  // 4. The four totals; Runs Scored flipped.
  await scene(4, run([[0.04, () => show('sum-runs')], [0.2, () => show('sum-runs-conceded')], [0.4, () => show('sum-wickets-taken')], [0.55, () => show('sum-wickets-lost')], [0.7, () => flip('sum-wickets-lost')], [0.94, () => flip('sum-wickets-lost')]]))
  // 5. Highest Total and Extras Conceded, each flipped.
  await scene(5, run([[0.04, () => show('sum-highest')], [0.2, () => flip('sum-highest')], [0.42, () => flip('sum-highest')], [0.5, () => show('sum-extras')], [0.75, () => flip('sum-extras')], [0.95, () => flip('sum-extras')]]))
  // 6. Batting: Team Batting (flipped) and Totals By Match.
  await tap(tabLike('Batting')).catch(() => {})
  await scene(6, run([[0.04, () => show('batting-card')], [0.35, () => flip('batting-card')], [0.5, () => flip('batting-card')], [0.58, () => show('totals-by-match')]]))
  // 7. How Your Team Gets Out, flipped.
  await scene(7, run([[0.04, () => show('dismissals')], [0.7, () => flip('dismissals')], [0.94, () => flip('dismissals')]]))
  // 8. Batting First Versus Chasing, flipped.
  await scene(8, run([[0.04, () => show('batting-first-chasing')], [0.45, () => flip('batting-first-chasing')], [0.93, () => flip('batting-first-chasing')]]))
  // 9. Where The Runs Come From, Runs By Batting Position.
  await scene(9, run([[0.04, () => show('runs-from')], [0.4, () => show('positions')], [0.7, () => flip('positions')], [0.95, () => flip('positions')]]))
  // 10. Boundaries and Runs At Each Venue (flipped).
  await scene(10, run([[0.04, () => show('boundaries')], [0.35, () => show('batting-venues')], [0.62, () => flip('batting-venues')], [0.95, () => flip('batting-venues')]]))
})
await browser.close()
